import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { trackPackage } from './tools/track.js';
import { getRates } from './tools/rates.js';
import { findLocations } from './tools/locations.js';
import { schedulePickup } from './tools/pickup.js';

const server = new Server(
  {
    name: 'mcp-ups',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

const tools: Tool[] = [
  {
    name: 'track_package',
    description: 'Track a UPS package by tracking number. Returns current status, location history, and estimated delivery.',
    inputSchema: {
      type: 'object',
      properties: {
        tracking_number: {
          type: 'string',
          description: 'UPS tracking number (e.g., 1Z999AA10123456784)',
        },
      },
      required: ['tracking_number'],
    },
  },
  {
    name: 'get_rates',
    description: 'Get UPS shipping rates between two addresses for a package.',
    inputSchema: {
      type: 'object',
      properties: {
        from_zip: {
          type: 'string',
          description: 'Origin ZIP code',
        },
        to_zip: {
          type: 'string',
          description: 'Destination ZIP code',
        },
        weight_lbs: {
          type: 'number',
          description: 'Package weight in pounds',
        },
        length_in: {
          type: 'number',
          description: 'Package length in inches',
        },
        width_in: {
          type: 'number',
          description: 'Package width in inches',
        },
        height_in: {
          type: 'number',
          description: 'Package height in inches',
        },
      },
      required: ['from_zip', 'to_zip', 'weight_lbs'],
    },
  },
  {
    name: 'find_locations',
    description: 'Find UPS Store locations, drop boxes, and access points near an address.',
    inputSchema: {
      type: 'object',
      properties: {
        address: {
          type: 'string',
          description: 'Address, city, or ZIP code to search near',
        },
        radius_miles: {
          type: 'number',
          description: 'Search radius in miles (default: 5)',
        },
        location_type: {
          type: 'string',
          enum: ['store', 'dropbox', 'access_point', 'all'],
          description: 'Type of UPS location to find',
        },
      },
      required: ['address'],
    },
  },
  {
    name: 'schedule_pickup',
    description: 'Schedule a UPS package pickup at your address. This is a real, billable commitment. Returns a preview unless confirm=true; with confirm=true it submits the pickup and reports the real confirmation number, or fails loudly if none is found.',
    inputSchema: {
      type: 'object',
      properties: {
        confirm: {
          type: 'boolean',
          description: 'Must be true to actually schedule the pickup. When false/omitted, returns a preview and schedules nothing.',
        },
        address: {
          type: 'string',
          description: 'Pickup address',
        },
        city: {
          type: 'string',
          description: 'City',
        },
        state: {
          type: 'string',
          description: 'State (2-letter code)',
        },
        zip: {
          type: 'string',
          description: 'ZIP code',
        },
        pickup_date: {
          type: 'string',
          description: 'Desired pickup date (YYYY-MM-DD format)',
        },
        num_packages: {
          type: 'number',
          description: 'Number of packages to pick up',
        },
        total_weight_lbs: {
          type: 'number',
          description: 'Total weight of all packages in pounds',
        },
      },
      required: ['address', 'city', 'state', 'zip', 'pickup_date'],
    },
  },
];

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'track_package': {
        const result = await trackPackage(args as { tracking_number: string });
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }
      case 'get_rates': {
        const result = await getRates(args as {
          from_zip: string;
          to_zip: string;
          weight_lbs: number;
          length_in?: number;
          width_in?: number;
          height_in?: number;
        });
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }
      case 'find_locations': {
        const result = await findLocations(args as {
          address: string;
          radius_miles?: number;
          location_type?: string;
        });
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }
      case 'schedule_pickup': {
        const result = await schedulePickup(args as {
          confirm?: boolean;
          address: string;
          city: string;
          state: string;
          zip: string;
          pickup_date: string;
          num_packages?: number;
          total_weight_lbs?: number;
        });
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return {
      content: [{ type: 'text', text: `Error: ${message}` }],
      isError: true,
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('UPS MCP server running on stdio');
}

main().catch(console.error);
