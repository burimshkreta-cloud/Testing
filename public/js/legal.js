import { api, fillShopDetails } from './lib.js';

const { settings } = await api('/shop');
fillShopDetails(settings);
