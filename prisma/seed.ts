import { PrismaClient, Role, Module, TaskStatus, TaskPriority, TicketStatus, TicketPriority, BusyLevel, DeviceType, DeviceStatus, AttendanceStatus, AlertType, AlertSeverity, InsightType } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  predictStockoutRisk,
  assessFailureRisk,
  generateAlertCandidates,
  generateDailySummary,
  generateShiftBriefing,
} from "../src/lib/ai";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "demo1234";

function daysAgo(days: number, hour = 12, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function daysFromNow(days: number, hour = 12, minute = 0) {
  return daysAgo(-days, hour, minute);
}

function pick<T>(arr: T[], i: number): T {
  return arr[i % arr.length];
}

async function main() {
  console.log("Seeding ROIS database...");

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // ── Restaurants ──────────────────────────────────────────────────────
  const downtown = await prisma.restaurant.create({
    data: { name: "QuickBite Downtown", location: "142 Main St, Springfield", timezone: "America/Chicago" },
  });
  const uptown = await prisma.restaurant.create({
    data: { name: "QuickBite Uptown", location: "88 Grand Ave, Springfield", timezone: "America/Chicago" },
  });

  // ── Users ────────────────────────────────────────────────────────────
  const manager = await prisma.user.create({
    data: {
      name: "Dana Ortiz",
      email: "manager@rois.dev",
      passwordHash,
      role: Role.MANAGER,
      performanceScore: 88,
      restaurantId: downtown.id,
    },
  });

  const shiftLeaderNames = ["Marcus Lee", "Priya Nair"];
  const shiftLeaders = await Promise.all(
    shiftLeaderNames.map((name, i) =>
      prisma.user.create({
        data: {
          name,
          email: i === 0 ? "shiftleader@rois.dev" : `shiftleader${i + 1}@rois.dev`,
          passwordHash,
          role: Role.SHIFT_LEADER,
          performanceScore: 75 + i * 4,
          restaurantId: downtown.id,
        },
      })
    )
  );

  const areaManager = await prisma.user.create({
    data: {
      name: "Elena Fischer",
      email: "area@rois.dev",
      passwordHash,
      role: Role.AREA_MANAGER,
      performanceScore: 90,
      restaurantId: downtown.id,
    },
  });

  const crewNames = [
    "Jordan Blake", "Sam Rivera", "Taylor Kim", "Casey Morgan",
    "Riley Chen", "Alex Torres", "Jamie Patel", "Morgan Diaz",
  ];
  const crew = await Promise.all(
    crewNames.map((name, i) =>
      prisma.user.create({
        data: {
          name,
          email: `crew${i + 1}@rois.dev`,
          passwordHash,
          role: Role.SHIFT_LEADER, // crew log in with limited/shift-scoped role
          performanceScore: 55 + ((i * 7) % 40),
          restaurantId: downtown.id,
        },
      })
    )
  );

  // A couple of uptown users so the Area Manager view has cross-restaurant data.
  await prisma.user.create({
    data: {
      name: "Chris Nakamura",
      email: "manager.uptown@rois.dev",
      passwordHash,
      role: Role.MANAGER,
      performanceScore: 81,
      restaurantId: uptown.id,
    },
  });

  const allStaff = [manager, ...shiftLeaders, ...crew];

  // ── Inventory Intelligence ──────────────────────────────────────────
  const inventoryData = [
    { name: "Beef Patties", category: "Protein", quantity: 180, unit: "pcs", reorderLevel: 150, dailyUsageRate: 220, supplierName: "Midwest Meats Co.", supplierDelayRiskScore: 20, expiryDays: 4 },
    { name: "Chicken Patties", category: "Protein", quantity: 40, unit: "pcs", reorderLevel: 120, dailyUsageRate: 160, supplierName: "Midwest Meats Co.", supplierDelayRiskScore: 25, expiryDays: 3 },
    { name: "Sesame Buns", category: "Bakery", quantity: 300, unit: "pcs", reorderLevel: 200, dailyUsageRate: 260, supplierName: "Springfield Bakery", supplierDelayRiskScore: 10, expiryDays: 2 },
    { name: "French Fries (Frozen)", category: "Sides", quantity: 90, unit: "kg", reorderLevel: 80, dailyUsageRate: 95, supplierName: "FarmFresh Distributors", supplierDelayRiskScore: 65, expiryDays: 60 },
    { name: "Cheese Slices", category: "Dairy", quantity: 220, unit: "pcs", reorderLevel: 150, dailyUsageRate: 140, supplierName: "Dairy Valley", supplierDelayRiskScore: 15, expiryDays: 10 },
    { name: "Lettuce", category: "Produce", quantity: 12, unit: "kg", reorderLevel: 15, dailyUsageRate: 8, supplierName: "FarmFresh Distributors", supplierDelayRiskScore: 65, expiryDays: 3 },
    { name: "Tomatoes", category: "Produce", quantity: 18, unit: "kg", reorderLevel: 12, dailyUsageRate: 6, supplierName: "FarmFresh Distributors", supplierDelayRiskScore: 65, expiryDays: 4 },
    { name: "Cola Syrup", category: "Beverage", quantity: 55, unit: "L", reorderLevel: 30, dailyUsageRate: 12, supplierName: "Beverage Partners Inc.", supplierDelayRiskScore: 5, expiryDays: 180 },
    { name: "Cooking Oil", category: "Kitchen Supply", quantity: 70, unit: "L", reorderLevel: 40, dailyUsageRate: 18, supplierName: "FarmFresh Distributors", supplierDelayRiskScore: 65, expiryDays: 90 },
    { name: "Napkins", category: "Packaging", quantity: 4000, unit: "pcs", reorderLevel: 2000, dailyUsageRate: 900, supplierName: "PackRight Supplies", supplierDelayRiskScore: 8, expiryDays: null },
    { name: "Milkshake Mix", category: "Dessert", quantity: 25, unit: "L", reorderLevel: 20, dailyUsageRate: 14, supplierName: "Dairy Valley", supplierDelayRiskScore: 15, expiryDays: 14 },
    { name: "Coffee Beans", category: "Beverage", quantity: 8, unit: "kg", reorderLevel: 10, dailyUsageRate: 3, supplierName: "Beverage Partners Inc.", supplierDelayRiskScore: 5, expiryDays: 45 },
  ];

  const inventoryItems = await Promise.all(
    inventoryData.map((d) =>
      prisma.inventoryItem.create({
        data: {
          name: d.name,
          category: d.category,
          quantity: d.quantity,
          unit: d.unit,
          reorderLevel: d.reorderLevel,
          dailyUsageRate: d.dailyUsageRate,
          expiryDate: d.expiryDays ? daysFromNow(d.expiryDays) : null,
          supplierName: d.supplierName,
          supplierDelayRiskScore: d.supplierDelayRiskScore,
          wasteQuantity: Math.round(d.quantity * 0.02 * 10) / 10,
          restaurantId: downtown.id,
        },
      })
    )
  );

  // ── Digital Operations: devices ─────────────────────────────────────
  const deviceData: { name: string; type: DeviceType; status: DeviceStatus }[] = [
    { name: "POS Terminal 1", type: DeviceType.POS, status: DeviceStatus.ONLINE },
    { name: "POS Terminal 2", type: DeviceType.POS, status: DeviceStatus.ONLINE },
    { name: "POS Terminal 3", type: DeviceType.POS, status: DeviceStatus.DEGRADED },
    { name: "Self-Order Kiosk 1", type: DeviceType.KIOSK, status: DeviceStatus.ONLINE },
    { name: "Self-Order Kiosk 2", type: DeviceType.KIOSK, status: DeviceStatus.OFFLINE },
    { name: "Kitchen Display System", type: DeviceType.KITCHEN_DISPLAY, status: DeviceStatus.ONLINE },
    { name: "Drive-Thru Headset Hub", type: DeviceType.DRIVE_THRU, status: DeviceStatus.DEGRADED },
  ];
  const devices = await Promise.all(
    deviceData.map((d) => prisma.device.create({ data: { ...d, restaurantId: downtown.id } } as never))
  );

  // ── Hygiene & Compliance ────────────────────────────────────────────
  const tempEquipment = [
    { name: "Walk-in Fridge", min: 0, max: 4 },
    { name: "Walk-in Freezer", min: -22, max: -15 },
    { name: "Grill Line", min: 60, max: 90 },
  ];
  const tempLogsData: { equipmentName: string; temperatureC: number; minSafeC: number; maxSafeC: number; withinRange: boolean; recordedAt: Date }[] = [];
  for (let day = 6; day >= 0; day--) {
    for (const eq of tempEquipment) {
      const mid = (eq.min + eq.max) / 2;
      // Freezer drifts out of range over the last day to create a real hygiene risk signal.
      const drift = eq.name === "Walk-in Freezer" && day <= 1 ? 6 : 0;
      const temperatureC = Math.round((mid + drift + (Math.random() * 2 - 1)) * 10) / 10;
      const withinRange = temperatureC >= eq.min && temperatureC <= eq.max;
      tempLogsData.push({
        equipmentName: eq.name,
        temperatureC,
        minSafeC: eq.min,
        maxSafeC: eq.max,
        withinRange,
        recordedAt: daysAgo(day, 6),
      });
      tempLogsData.push({
        equipmentName: eq.name,
        temperatureC: temperatureC + (Math.random() * 0.5 - 0.25),
        minSafeC: eq.min,
        maxSafeC: eq.max,
        withinRange,
        recordedAt: daysAgo(day, 18),
      });
    }
  }
  await prisma.temperatureLog.createMany({ data: tempLogsData.map((t) => ({ ...t, restaurantId: downtown.id })) });

  const complianceTaskData = [
    { title: "Morning opening HACCP checklist", category: "HACCP", dueDate: daysAgo(0, 8), status: TaskStatus.COMPLETED },
    { title: "Handwashing station audit", category: "Hygiene", dueDate: daysAgo(1, 14), status: TaskStatus.COMPLETED },
    { title: "Pest control walkthrough", category: "HACCP", dueDate: daysFromNow(2, 10), status: TaskStatus.PENDING },
    { title: "Freezer temperature deviation review", category: "HACCP", dueDate: daysAgo(0, 20), status: TaskStatus.PENDING, autoGenerated: true },
    { title: "Weekly allergen labeling check", category: "Compliance", dueDate: daysAgo(2, 9), status: TaskStatus.OVERDUE },
  ];
  await prisma.complianceTask.createMany({
    data: complianceTaskData.map((c) => ({
      title: c.title,
      category: c.category,
      dueDate: c.dueDate,
      status: c.status,
      completedAt: c.status === TaskStatus.COMPLETED ? c.dueDate : null,
      autoGenerated: c.autoGenerated ?? false,
      restaurantId: downtown.id,
    })),
  });

  // ── Maintenance & Predictive Repairs ────────────────────────────────
  const ticketData = [
    { equipmentName: "Ice Cream Machine", issue: "Not dispensing — compressor fault", status: TicketStatus.OPEN, priority: TicketPriority.HIGH, downtimeMinutes: 480, count: 3 },
    { equipmentName: "Ice Cream Machine", issue: "Recurring error code E4", status: TicketStatus.RESOLVED, priority: TicketPriority.MEDIUM, downtimeMinutes: 90, count: 3 },
    { equipmentName: "Fryer 2", issue: "Oil temperature inconsistent", status: TicketStatus.IN_PROGRESS, priority: TicketPriority.HIGH, downtimeMinutes: 60, count: 2 },
    { equipmentName: "Fryer 2", issue: "Thermostat replaced last month, drifting again", status: TicketStatus.OPEN, priority: TicketPriority.MEDIUM, downtimeMinutes: 30, count: 2 },
    { equipmentName: "Drive-Thru Headset", issue: "Static interference on channel 2", status: TicketStatus.OPEN, priority: TicketPriority.LOW, downtimeMinutes: 15, count: 1 },
    { equipmentName: "Walk-in Freezer Compressor", issue: "Running warm, condenser needs cleaning", status: TicketStatus.OPEN, priority: TicketPriority.CRITICAL, downtimeMinutes: 20, count: 1 },
  ];
  await Promise.all(
    ticketData.map((t, i) =>
      prisma.maintenanceTicket.create({
        data: {
          equipmentName: t.equipmentName,
          issue: t.issue,
          status: t.status,
          priority: t.priority,
          downtimeMinutes: t.downtimeMinutes,
          failureRiskScore: assessFailureRisk(t, t.count).score,
          createdAt: daysAgo(6 - i),
          resolvedAt: t.status === TicketStatus.RESOLVED ? daysAgo(1) : null,
          reportedById: pick(allStaff, i).id,
          restaurantId: downtown.id,
        },
      })
    )
  );

  // ── Shifts + assignments ────────────────────────────────────────────
  const shiftPlan: { dayOffset: number; startHour: number; endHour: number; busy: BusyLevel; recommended: number; actual: number; leader: (typeof shiftLeaders)[number] }[] = [
    { dayOffset: 0, startHour: 6, endHour: 14, busy: BusyLevel.NORMAL, recommended: 5, actual: 5, leader: shiftLeaders[0] },
    { dayOffset: 0, startHour: 12, endHour: 20, busy: BusyLevel.PEAK, recommended: 8, actual: 5, leader: shiftLeaders[1] },
    { dayOffset: 1, startHour: 6, endHour: 14, busy: BusyLevel.NORMAL, recommended: 5, actual: 5, leader: shiftLeaders[0] },
    { dayOffset: 1, startHour: 14, endHour: 22, busy: BusyLevel.BUSY, recommended: 7, actual: 6, leader: shiftLeaders[1] },
    { dayOffset: 2, startHour: 6, endHour: 14, busy: BusyLevel.QUIET, recommended: 4, actual: 4, leader: shiftLeaders[0] },
  ];

  const shifts = [];
  for (const s of shiftPlan) {
    const startTime = daysFromNow(s.dayOffset, s.startHour);
    const endTime = daysFromNow(s.dayOffset, s.endHour);
    const shift = await prisma.shift.create({
      data: {
        startTime,
        endTime,
        predictedBusyLevel: s.busy,
        recommendedStaffCount: s.recommended,
        actualStaffCount: s.actual,
        shiftLeaderId: s.leader.id,
        restaurantId: downtown.id,
      },
    });
    shifts.push(shift);
    const assigned = crew.slice(0, s.actual);
    await prisma.shiftAssignment.createMany({
      data: assigned.map((u, i) => ({
        shiftId: shift.id,
        userId: u.id,
        station: pick(["Grill", "Fries", "Register", "Drive-Thru", "Assembly"], i),
      })),
    });
  }

  // ── Tasks (upgraded task system) ────────────────────────────────────
  const taskData = [
    { title: "Restock walk-in freezer from delivery", module: Module.INVENTORY, priority: TaskPriority.HIGH, status: TaskStatus.PENDING, dueDate: daysFromNow(0, 16), assignedTo: shiftLeaders[0] },
    { title: "Reorder lettuce and tomatoes", module: Module.INVENTORY, priority: TaskPriority.HIGH, status: TaskStatus.PENDING, dueDate: daysFromNow(0, 18) },
    { title: "Investigate Kiosk 2 outage", module: Module.OPERATIONS, priority: TaskPriority.CRITICAL, status: TaskStatus.OVERDUE, dueDate: daysAgo(1, 9), assignedTo: manager },
    { title: "Reboot POS Terminal 3", module: Module.OPERATIONS, priority: TaskPriority.MEDIUM, status: TaskStatus.OVERDUE, dueDate: daysAgo(2, 10) },
    { title: "Complete freezer temperature deviation review", module: Module.HYGIENE, priority: TaskPriority.CRITICAL, status: TaskStatus.PENDING, dueDate: daysFromNow(0, 20) },
    { title: "Schedule extra staff for Friday peak shift", module: Module.STAFFING, priority: TaskPriority.HIGH, status: TaskStatus.IN_PROGRESS, dueDate: daysFromNow(1, 12), assignedTo: manager },
    { title: "Submit ice cream machine repair request", module: Module.MAINTENANCE, priority: TaskPriority.HIGH, status: TaskStatus.IN_PROGRESS, dueDate: daysFromNow(0, 17), assignedTo: shiftLeaders[1] },
    { title: "Clean condenser on walk-in freezer compressor", module: Module.MAINTENANCE, priority: TaskPriority.CRITICAL, status: TaskStatus.OVERDUE, dueDate: daysAgo(1, 8) },
    { title: "Weekly deep-clean fryer station", module: Module.HYGIENE, priority: TaskPriority.MEDIUM, status: TaskStatus.COMPLETED, dueDate: daysAgo(2, 15), completedAt: daysAgo(2, 15) },
  ];
  const inventoryById = Object.fromEntries(inventoryItems.map((i) => [i.name, i]));
  for (const t of taskData) {
    let aiSuggestion: string | null = null;
    if (t.module === Module.INVENTORY) {
      const item = inventoryById["Lettuce"];
      aiSuggestion = item ? predictStockoutRisk(item).reason : null;
    }
    if (t.module === Module.MAINTENANCE) {
      aiSuggestion = "Repeated equipment faults detected — prioritize before next peak shift.";
    }
    await prisma.task.create({
      data: {
        title: t.title,
        module: t.module,
        priority: t.priority,
        status: t.status,
        dueDate: t.dueDate,
        completedAt: t.completedAt ?? null,
        assignedToId: t.assignedTo?.id,
        aiSuggestion,
        restaurantId: downtown.id,
      },
    });
  }

  // ── Attendance, training, performance ───────────────────────────────
  const attendanceRows: { userId: string; date: Date; status: AttendanceStatus; minutesLate: number }[] = [];
  for (let day = 6; day >= 0; day--) {
    crew.forEach((u, i) => {
      const roll = (i + day) % 10;
      let status: AttendanceStatus = AttendanceStatus.PRESENT;
      let minutesLate = 0;
      if (roll === 0) { status = AttendanceStatus.ABSENT; }
      else if (roll <= 2) { status = AttendanceStatus.LATE; minutesLate = 5 + roll * 6; }
      attendanceRows.push({ userId: u.id, date: daysAgo(day), status, minutesLate });
    });
  }
  await prisma.attendance.createMany({
    data: attendanceRows.map((a) => ({ ...a, restaurantId: downtown.id })),
  });

  const trainingModules = ["Food Safety Basics", "Grill Station Certification", "Customer Service Standards", "POS Operations"];
  await prisma.trainingProgress.createMany({
    data: crew.flatMap((u, i) =>
      trainingModules.map((m, j) => ({
        moduleName: m,
        progressPercent: Math.min(100, 20 + ((i * 13 + j * 27) % 100)),
        completedAt: (i + j) % 3 === 0 ? daysAgo(j + 1) : null,
        userId: u.id,
        restaurantId: downtown.id,
      }))
    ),
  });

  await prisma.performanceMetric.createMany({
    data: crew.map((u, i) => ({
      periodStart: daysAgo(7),
      periodEnd: daysAgo(0),
      speedEfficiency: 60 + ((i * 9) % 35),
      reliabilityScore: 55 + ((i * 11) % 40),
      teamworkScore: 65 + ((i * 5) % 30),
      userId: u.id,
      restaurantId: downtown.id,
    })),
  });

  // ── Analytics time series (14 days) ─────────────────────────────────
  const analyticsRows: { metricType: string; value: number; timestamp: Date }[] = [];
  for (let day = 13; day >= 0; day--) {
    const t = daysAgo(day, 20);
    analyticsRows.push(
      { metricType: "SALES_EFFICIENCY", value: 70 + Math.round(Math.sin(day) * 10 + Math.random() * 8), timestamp: t },
      { metricType: "LABOR_EFFICIENCY", value: 65 + Math.round(Math.cos(day) * 8 + Math.random() * 8), timestamp: t },
      { metricType: "WASTE_PERCENT", value: Math.max(1, Math.round(4 + Math.sin(day / 2) * 2)), timestamp: t },
      { metricType: "CUSTOMER_DELAY_INDEX", value: Math.max(0, Math.round(20 + Math.cos(day / 2) * 12)), timestamp: t },
      { metricType: "HYGIENE_SCORE", value: Math.min(100, 80 + Math.round(Math.sin(day / 3) * 10)), timestamp: t }
    );
  }
  await prisma.analytics.createMany({
    data: analyticsRows.map((a) => ({ ...a, restaurantId: downtown.id })),
  });

  // ── Predictive alerts (via the AI alert engine) ─────────────────────
  const openTickets = await prisma.maintenanceTicket.findMany({ where: { restaurantId: downtown.id } });
  const ticketCounts = openTickets.reduce<Record<string, number>>((acc, t) => {
    acc[t.equipmentName] = (acc[t.equipmentName] ?? 0) + 1;
    return acc;
  }, {});
  const overdueTasks = await prisma.task.findMany({
    where: { restaurantId: downtown.id, status: { in: [TaskStatus.OVERDUE, TaskStatus.PENDING] }, dueDate: { lt: new Date() } },
  });
  const tempLogs = await prisma.temperatureLog.findMany({ where: { restaurantId: downtown.id } });
  const complianceTasks = await prisma.complianceTask.findMany({ where: { restaurantId: downtown.id } });

  const candidates = generateAlertCandidates({
    restaurantName: downtown.name,
    inventoryItems,
    maintenanceTickets: openTickets.map((t) => ({ ...t, equipmentTicketCount: ticketCounts[t.equipmentName] ?? 1 })),
    shifts,
    overdueTasks: overdueTasks.map((t) => ({ id: t.id, title: t.title, dueDate: t.dueDate!, module: t.module })),
    devices,
    tempLogs,
    complianceTasks,
  });

  await prisma.alert.createMany({
    data: candidates.map((c) => ({
      type: c.type as AlertType,
      severity: c.severity as AlertSeverity,
      message: c.message,
      module: c.module as Module,
      aiGenerated: true,
      restaurantId: downtown.id,
    })),
  });

  // A couple of manually-logged (non-AI) alerts for realism.
  await prisma.alert.createMany({
    data: [
      {
        type: AlertType.OTHER,
        severity: AlertSeverity.LOW,
        message: "Customer feedback card flagged slow drive-thru wait on Saturday.",
        module: Module.OPERATIONS,
        aiGenerated: false,
        restaurantId: downtown.id,
      },
    ],
  });

  // ── OpsAI insights (daily summary + shift briefing) ─────────────────
  const opsContext = {
    restaurantName: downtown.name,
    inventoryItems,
    maintenanceTickets: openTickets.map((t) => ({ ...t, equipmentTicketCount: ticketCounts[t.equipmentName] ?? 1 })),
    shifts,
    overdueTasks: overdueTasks.map((t) => ({ title: t.title, dueDate: t.dueDate!, module: t.module })),
    devices,
    tempLogs,
    complianceTasks,
  };

  await prisma.opsAiInsight.create({
    data: {
      type: InsightType.DAILY_SUMMARY,
      title: "Today's Operations Summary",
      content: generateDailySummary(opsContext),
      restaurantId: downtown.id,
    },
  });

  const peakShift = shifts.find((s) => s.predictedBusyLevel === BusyLevel.PEAK) ?? shifts[0];
  await prisma.opsAiInsight.create({
    data: {
      type: InsightType.SHIFT_BRIEFING,
      title: "Upcoming Shift Briefing",
      content: generateShiftBriefing(opsContext, peakShift),
      shiftId: peakShift.id,
      restaurantId: downtown.id,
    },
  });

  console.log("Seed complete.");
  console.log("Demo accounts (password: demo1234):");
  console.log(`  Manager:       ${manager.email}`);
  console.log(`  Shift Leader:  ${shiftLeaders[0].email}`);
  console.log(`  Area Manager:  ${areaManager.email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
