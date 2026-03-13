"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.trackPackage = trackPackage;
const browser_js_1 = require("../browser.js");
async function trackPackage(args) {
    const { tracking_number } = args;
    const browser = await (0, browser_js_1.getBrowser)();
    const page = await (0, browser_js_1.newPage)(browser);
    try {
        const url = `https://www.ups.com/track?track=yes&trackNums=${encodeURIComponent(tracking_number)}&loc=en_US`;
        await page.goto(url, {
            waitUntil: 'networkidle',
            timeout: 30000,
        });
        // Wait for tracking results
        await page.waitForSelector('[data-testid="tracking-details"], .ups-tracking-result, #ups-tracking-results, .trackingDetails', {
            timeout: 15000,
        }).catch(() => null);
        // Give dynamic content time to load
        await page.waitForTimeout(2000);
        // Extract tracking information
        const result = await page.evaluate(() => {
            const getText = (selector) => {
                const el = document.querySelector(selector);
                return el?.textContent?.trim() || '';
            };
            // Try various selectors for status
            const statusSelectors = [
                '[data-testid="current-status"]',
                '.ups-tracking-status',
                '.shipment-status',
                'h2.status',
                '.activity-status',
            ];
            let status = '';
            for (const sel of statusSelectors) {
                status = getText(sel);
                if (status)
                    break;
            }
            // Delivery estimate
            const deliverySelectors = [
                '[data-testid="scheduled-delivery"]',
                '.delivery-date',
                '.estimated-delivery',
                '.deliveryDate',
            ];
            let estimatedDelivery = '';
            for (const sel of deliverySelectors) {
                estimatedDelivery = getText(sel);
                if (estimatedDelivery)
                    break;
            }
            // Activity/events
            const events = [];
            const activityRows = document.querySelectorAll('.activity-row, .shipment-activity tr, [data-testid="activity-row"]');
            activityRows.forEach((row) => {
                const cells = row.querySelectorAll('td, .activity-cell');
                if (cells.length >= 3) {
                    events.push({
                        date: cells[0]?.textContent?.trim() || '',
                        time: cells[1]?.textContent?.trim() || '',
                        location: cells[2]?.textContent?.trim() || '',
                        status: cells[3]?.textContent?.trim() || '',
                        description: cells[4]?.textContent?.trim() || '',
                    });
                }
            });
            return { status, estimatedDelivery, events };
        });
        // If no structured data found, get page text for analysis
        if (!result.status && result.events.length === 0) {
            const pageText = await page.evaluate(() => {
                const body = document.body.innerText;
                // Extract relevant portion
                const lines = body.split('\n').filter(l => l.trim().length > 0);
                return lines.slice(0, 50).join('\n');
            });
            return {
                tracking_number,
                status: 'Data extracted from page',
                events: [],
                error: `Could not parse structured data. Page content:\n${pageText}`,
            };
        }
        return {
            tracking_number,
            status: result.status || 'Unknown',
            estimated_delivery: result.estimatedDelivery || undefined,
            events: result.events,
        };
    }
    catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        return {
            tracking_number,
            status: 'Error',
            events: [],
            error: message,
        };
    }
    finally {
        await page.close();
    }
}
