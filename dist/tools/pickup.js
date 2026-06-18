"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.schedulePickup = schedulePickup;
const browser_js_1 = require("../browser.js");
async function schedulePickup(args) {
    const { address, city, state, zip, pickup_date, num_packages = 1, total_weight_lbs = 5 } = args;
    // CONFIRM GATE: short-circuit BEFORE launching any browser / network / mutation.
    if (args.confirm !== true) {
        return {
            success: false,
            pickup_date,
            address: `${address}, ${city}, ${state} ${zip}`,
            message: `PREVIEW ONLY \u2014 no pickup was scheduled and no browser was launched. This will schedule a real UPS pickup on ${pickup_date} for ${num_packages} package(s) (~${total_weight_lbs} lbs), which is a billable commitment. To actually schedule, call schedule_pickup again with confirm=true.`,
            instructions: "Re-run with { confirm: true } to schedule the pickup.",
        };
    }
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
        // confirm === true: attempt to actually submit the pickup request.
        const submitBtn = await page.$('button[type="submit"], button:has-text("Schedule Pickup"), button:has-text("Confirm"), button:has-text("Submit")');
        if (!submitBtn) {
            return {
                success: false,
                pickup_date,
                address: `${address}, ${city}, ${state} ${zip}`,
                message: 'Could not find a submit button on the UPS pickup form, so NO pickup was scheduled. Complete scheduling on the official site (ups.com/pickup/schedule).',
                error: 'Submit control not found',
            };
        }
        await submitBtn.click();
        await page.waitForTimeout(4000);
        // VERIFY-OR-FAIL-LOUD: read a REAL confirmation number. Never fabricate one.
        const confirmation = await page.evaluate(() => {
            const text = (document.body && document.body.innerText) || '';
            const m = text.match(/(?:confirmation|pickup|reference)\s*(?:number|no\.?|#|id)?\s*[:#]?\s*([A-Z0-9-]{4,})/i);
            return m ? m[1] : '';
        });
        if (!confirmation) {
            return {
                success: false,
                pickup_date,
                address: `${address}, ${city}, ${state} ${zip}`,
                message: 'Submitted the pickup request but no real confirmation number was found on the page. Do NOT assume the pickup is scheduled \u2014 verify on the official UPS site (ups.com) before re-trying.',
                error: 'No confirmation number returned',
            };
        }
        return {
            success: true,
            confirmation_number: confirmation,
            pickup_date,
            address: `${address}, ${city}, ${state} ${zip}`,
            message: 'Pickup scheduled. Confirmation number read from the UPS confirmation page.',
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
