"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.schedulePickup = schedulePickup;
const browser_js_1 = require("../browser.js");
async function schedulePickup(args) {
    const { address, city, state, zip, pickup_date, num_packages = 1, total_weight_lbs = 5 } = args;
    const browser = await (0, browser_js_1.getBrowser)();
    const page = await (0, browser_js_1.newPage)(browser);
    try {
        await page.goto('https://www.ups.com/pickup/schedule', {
            waitUntil: 'networkidle',
            timeout: 30000,
        });
        await page.waitForTimeout(2000);
        // This flow requires authentication - provide instructions instead
        const requiresAuth = await page.$('.login-required, #loginForm, [data-testid="login"]') !== null;
        if (requiresAuth) {
            return {
                success: false,
                pickup_date,
                address: `${address}, ${city}, ${state} ${zip}`,
                message: 'Scheduling a pickup requires a UPS account login',
                instructions: [
                    '1. Visit https://www.ups.com/pickup/schedule',
                    '2. Sign in to your UPS account',
                    `3. Enter pickup address: ${address}, ${city}, ${state} ${zip}`,
                    `4. Select pickup date: ${pickup_date}`,
                    `5. Enter package details: ${num_packages} package(s), ${total_weight_lbs} lbs total`,
                    '6. Confirm and schedule pickup',
                ].join('\n'),
                error: 'Authentication required for pickup scheduling',
            };
        }
        // If not requiring auth, attempt to fill the form
        const addressInput = await page.$('#pickupAddress, [name="address"]');
        if (addressInput)
            await addressInput.fill(address);
        const cityInput = await page.$('#city, [name="city"]');
        if (cityInput)
            await cityInput.fill(city);
        const stateInput = await page.$('#state, [name="state"]');
        if (stateInput)
            await stateInput.fill(state);
        const zipInput = await page.$('#zip, #postalCode, [name="zip"]');
        if (zipInput)
            await zipInput.fill(zip);
        return {
            success: false,
            pickup_date,
            address: `${address}, ${city}, ${state} ${zip}`,
            message: 'Pickup scheduling initiated - authentication may be required',
            instructions: `To complete pickup scheduling, visit https://www.ups.com/pickup/schedule and sign in with your UPS account credentials.`,
        };
    }
    catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        return {
            success: false,
            pickup_date,
            address: `${address}, ${city}, ${state} ${zip}`,
            message: 'Error accessing UPS pickup scheduling',
            error: message,
        };
    }
    finally {
        await page.close();
    }
}
