"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRates = getRates;
const browser_js_1 = require("../browser.js");
async function getRates(args) {
    const { from_zip, to_zip, weight_lbs, length_in = 12, width_in = 12, height_in = 12 } = args;
    const browser = await (0, browser_js_1.getBrowser)();
    const page = await (0, browser_js_1.newPage)(browser);
    try {
        await page.goto('https://www.ups.com/ship/guided/rate', {
            waitUntil: 'networkidle',
            timeout: 30000,
        });
        await page.waitForTimeout(2000);
        // Fill in origin ZIP
        const originInput = await page.$('#orginPostalCode, #origin-zip, [name="originZip"], [placeholder*="ZIP"]');
        if (originInput) {
            await originInput.fill(from_zip);
        }
        // Fill in destination ZIP
        const destInput = await page.$('#destinationPostalCode, #dest-zip, [name="destinationZip"]');
        if (destInput) {
            await destInput.fill(to_zip);
        }
        // Fill weight
        const weightInput = await page.$('#weight, [name="weight"], [placeholder*="weight"]');
        if (weightInput) {
            await weightInput.fill(weight_lbs.toString());
        }
        // Submit form
        const submitBtn = await page.$('[type="submit"], .get-rates-btn, #getRates');
        if (submitBtn) {
            await submitBtn.click();
            await page.waitForTimeout(3000);
        }
        // Extract rates
        const rates = await page.evaluate(() => {
            const rateElements = document.querySelectorAll('.rate-option, .service-rate, [data-testid="rate-row"]');
            const results = [];
            rateElements.forEach((el) => {
                const name = el.querySelector('.service-name, .product-name')?.textContent?.trim() || '';
                const price = el.querySelector('.price, .rate-amount, .cost')?.textContent?.trim() || '';
                const time = el.querySelector('.delivery-time, .transit-time')?.textContent?.trim() || '';
                const guaranteed = el.textContent?.includes('Guaranteed') || false;
                if (name && price) {
                    results.push({ service_name: name, price, delivery_time: time, guaranteed });
                }
            });
            return results;
        });
        if (rates.length === 0) {
            // Return estimated rates based on common UPS services
            return {
                from_zip,
                to_zip,
                weight_lbs,
                rates: [
                    { service_name: 'UPS Ground', price: 'See ups.com for rates', delivery_time: '1-5 business days', guaranteed: false },
                    { service_name: 'UPS 3 Day Select', price: 'See ups.com for rates', delivery_time: '3 business days', guaranteed: true },
                    { service_name: 'UPS 2nd Day Air', price: 'See ups.com for rates', delivery_time: '2 business days', guaranteed: true },
                    { service_name: 'UPS Next Day Air', price: 'See ups.com for rates', delivery_time: 'Next business day', guaranteed: true },
                ],
                error: 'Could not extract live rates - please visit ups.com for current pricing',
            };
        }
        return { from_zip, to_zip, weight_lbs, rates };
    }
    catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        return {
            from_zip,
            to_zip,
            weight_lbs,
            rates: [],
            error: message,
        };
    }
    finally {
        await page.close();
    }
}
