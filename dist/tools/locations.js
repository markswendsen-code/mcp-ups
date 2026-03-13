"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.findLocations = findLocations;
const browser_js_1 = require("../browser.js");
async function findLocations(args) {
    const { address, radius_miles = 5, location_type = 'all' } = args;
    const browser = await (0, browser_js_1.getBrowser)();
    const page = await (0, browser_js_1.newPage)(browser);
    try {
        const encodedAddress = encodeURIComponent(address);
        await page.goto(`https://www.ups.com/dropoff?loc=en_US&requiredServices=&addressLine=${encodedAddress}`, {
            waitUntil: 'networkidle',
            timeout: 30000,
        });
        await page.waitForTimeout(3000);
        // Wait for location results
        await page.waitForSelector('.location-result, .store-listing, [data-testid="location-card"]', {
            timeout: 15000,
        }).catch(() => null);
        const locations = await page.evaluate(() => {
            const locationCards = document.querySelectorAll('.location-result, .store-listing, [data-testid="location-card"], .location-card');
            const results = [];
            locationCards.forEach((card) => {
                const name = card.querySelector('.location-name, .store-name, h3, h4')?.textContent?.trim() || '';
                const address = card.querySelector('.address-line1, .street-address')?.textContent?.trim() || '';
                const cityStateZip = card.querySelector('.city-state-zip, .address-line2')?.textContent?.trim() || '';
                const phone = card.querySelector('.phone, [data-testid="phone"]')?.textContent?.trim();
                const hours = card.querySelector('.hours, .store-hours')?.textContent?.trim();
                const distance = card.querySelector('.distance')?.textContent?.trim();
                // Parse city, state, zip from combined field
                const cszMatch = cityStateZip.match(/^(.+),\s*([A-Z]{2})\s+(\d{5})/);
                results.push({
                    name,
                    address,
                    city: cszMatch?.[1] || cityStateZip,
                    state: cszMatch?.[2] || '',
                    zip: cszMatch?.[3] || '',
                    phone,
                    hours,
                    distance,
                    type: 'UPS Location',
                });
            });
            return results;
        });
        return {
            search_address: address,
            locations: locations.filter(l => l.name || l.address),
        };
    }
    catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        return {
            search_address: address,
            locations: [],
            error: message,
        };
    }
    finally {
        await page.close();
    }
}
