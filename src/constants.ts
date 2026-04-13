/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DrinkType, Method } from './types';

export const METHODS: Method[] = ['BREW', 'GET', 'PROPFIND', 'WHEN'];

export const DRINK_TYPES: DrinkType[] = [
  'Coffee',
  'Latte',
  'Cappuccino',
  'Espresso',
  'Americano',
  'Mocha'
];

export const MODIFIERS = [
  'Milk',
  'Sugar',
  'Syrup',
  'Cream',
  'Cinnamon'
];

export const ORDER_TEMPLATES = [
  "I need a {drink} with {modifiers}.",
  "Can I get a {drink}?",
  "One {drink}, please. Add {modifiers}.",
  "Emergency {drink} required!",
  "Datacenter needs {drink} with {modifiers} to stay awake.",
  "Protocol request: {drink} + {modifiers}.",
  "A simple {drink} will do.",
  "Make it a {drink} with extra {modifiers}."
];

export const INITIAL_POTS = [
  {
    id: 'POT-01',
    name: 'coffee',
    state: 'Idle',
    brewSpeed: 5000,
    slots: 2,
    activeJobs: 0,
    reliability: 0.7,
    supportedDrinks: ['Coffee'],
    load: 0,
    isInfected: false,
    position: { x: 25, y: 40 },
    lastCheckedAt: 0
  }
];

export const POT_TEMPLATES = [
  { drink: 'Coffee', cost: 0, rewardMult: 1, speed: 5000 },
  { drink: 'Espresso', cost: 40, rewardMult: 1.5, speed: 4000 },
  { drink: 'Americano', cost: 60, rewardMult: 1.8, speed: 4500 },
  { drink: 'Latte', cost: 100, rewardMult: 2.5, speed: 6000 },
  { drink: 'Cappuccino', cost: 120, rewardMult: 3.0, speed: 7000 },
  { drink: 'Mocha', cost: 200, rewardMult: 4.5, speed: 8000 }
];

export const UPGRADE_COSTS = {
  NEW_POT: 50, // Base cost + template cost
  BREW_SPEED: 20,
  SLOTS: 30,
  RELIABILITY: 15,
  AI_ASSISTANT: 100,
  SYSTEM_HANDLING: 40
};
