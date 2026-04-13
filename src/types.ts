/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Method = 'BREW' | 'GET' | 'PROPFIND' | 'WHEN';

export type DrinkType = 'Coffee' | 'Latte' | 'Cappuccino' | 'Espresso' | 'Americano' | 'Mocha';

export interface Order {
  id: string;
  naturalLanguage: string;
  drink: DrinkType;
  modifiers: string[];
  value: number;
  expiresAt: number; // timestamp
  receivedAt: number; // timestamp
  status?: 'completed' | 'expired';
  isBeingHandledByAI?: boolean;
  brewingInPotId?: string;
}

export type PotState = 'Idle' | 'Brewing' | 'Overloaded' | 'Error' | 'Teapot';

export interface CoffeePot {
  id: string;
  name: string;
  state: PotState;
  brewSpeed: number; // ms
  slots: number;
  activeJobs: number;
  reliability: number; // 0-1
  supportedDrinks: DrinkType[];
  load: number; // 0-100
  isInfected: boolean;
  infectionCooldownUntil: number; // timestamp
  position: { x: number; y: number };
  lastCheckedAt: number; // timestamp
  rewardMult: number;
}

export interface GameState {
  money: number;
  orders: Order[];
  pots: CoffeePot[];
  syslog: LogEntry[];
  currentTime: number;
  aiAssistantLevel: number;
  systemUpgrades: {
    requestHandling: number;
    errorReduction: number;
    minigameTolerance: number;
  };
}

export interface LogEntry {
  id: string;
  timestamp: number;
  type: 'request' | 'response' | 'error' | 'system';
  message: string;
}

export interface RequestData {
  method: Method;
  orderId: string;
  drink: DrinkType | '';
  modifiers: string[];
  potId: string;
}
