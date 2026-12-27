/** An error whose message is safe to show to the person using the site. */
export class UserError extends Error {
  constructor(message, { status = 400, code = 'invalid', field } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.field = field;
  }
}
