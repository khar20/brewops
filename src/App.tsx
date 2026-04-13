/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Coffee, 
  Terminal as TerminalIcon, 
  Network, 
  Settings, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  DollarSign,
  Cpu,
  Zap,
  ShieldAlert,
  Pencil,
  XCircle,
  Bot
} from 'lucide-react';

import { 
  GameState, 
  Order, 
  CoffeePot, 
  LogEntry, 
  RequestData, 
  Method, 
  DrinkType,
  PotState
} from './types';

import { 
  METHODS, 
  DRINK_TYPES, 
  MODIFIERS, 
  ORDER_TEMPLATES, 
  INITIAL_POTS, 
  UPGRADE_COSTS,
  POT_TEMPLATES
} from './constants';

// --- Utils ---

const generateOrder = (time: number, availableDrinks: DrinkType[]): Order => {
  const drink = availableDrinks.length > 0 
    ? availableDrinks[Math.floor(Math.random() * availableDrinks.length)]
    : DRINK_TYPES[Math.floor(Math.random() * DRINK_TYPES.length)];
    
  const numModifiers = Math.floor(Math.random() * 3);
  const selectedModifiers: string[] = [];
  for (let i = 0; i < numModifiers; i++) {
    const mod = MODIFIERS[Math.floor(Math.random() * MODIFIERS.length)];
    if (!selectedModifiers.includes(mod)) selectedModifiers.push(mod);
  }

  // Filter templates based on whether they support modifiers
  const hasModifiers = selectedModifiers.length > 0;
  const suitableTemplates = ORDER_TEMPLATES.filter(t => t.includes('{modifiers}') === hasModifiers);
  
  // Fallback if no templates match (shouldn't happen with current constants)
  const template = (suitableTemplates.length > 0 ? suitableTemplates : ORDER_TEMPLATES)[Math.floor(Math.random() * (suitableTemplates.length || ORDER_TEMPLATES.length))];
  
  let naturalLanguage = template.replace('{drink}', drink);
  if (hasModifiers) {
    naturalLanguage = naturalLanguage.replace('{modifiers}', selectedModifiers.join(', '));
  }

  return {
    id: `ord-${Math.random().toString(36).substr(2, 4).toLowerCase()}`,
    naturalLanguage: naturalLanguage.toLowerCase(),
    drink,
    modifiers: selectedModifiers,
    value: 5 + (selectedModifiers.length * 1.5),
    expiresAt: Math.floor(time / 1000) + 15 + Math.floor(Math.random() * 15), // 15-30 seconds
    receivedAt: Math.floor(time / 1000)
  };
};

const TUTORIAL_STEPS = [
  { text: "Welcome to BrewOps. You are the lead operator of a high-performance coffee datacenter." },
  { text: "Order Intake: Incoming HTCPCP requests appear here. You must process them in sequence." },
  { text: "Request Builder: Construct your protocol commands. Match the drink and additions to the order." },
  { text: "Network Topology: Monitor your nodes. Green means brewing, magenta means infected!" },
  { text: "Infrastructure: Provision new hardware or upgrade your AI assistant to automate tasks." },
  { text: "System Log: All protocol traffic and system alerts are logged here. Watch for errors." }
];

const COFFEE_ASCII = `
   ( (
    ) )
  ........
  |      |]
  \\      /
   \`----'
`;

const getAsciiProgress = (progress: number, width: number = 20) => {
  const filled = Math.floor((progress / 100) * width);
  const empty = width - filled;
  return `[${'#'.repeat(filled)}${'.'.repeat(empty)}] ${progress.toFixed(0)}%`;
};

// --- Components ---

export default function App() {
  const [gameState, setGameState] = useState<GameState>({
    money: 50,
    orders: [],
    pots: (INITIAL_POTS as any[]).map(p => ({ ...p, id: 'coffee-01', name: 'coffee', rewardMult: 1, infectionCooldownUntil: 0 })) as CoffeePot[],
    syslog: [],
    currentTime: Date.now(),
    aiAssistantLevel: 0,
    systemUpgrades: {
      requestHandling: 0,
      errorReduction: 0,
      minigameTolerance: 0
    }
  });

  const [gameStarted, setGameStarted] = useState(false);
  const [tutorialStep, setTutorialStep] = useState<number | null>(null);
  const [cliInput, setCliInput] = useState('');

  const [feedback, setFeedback] = useState<{ id: string; type: 'success' | 'error' | 'virus' | 'expired'; message: string }[]>([]);
  const [activeTab, setActiveTab] = useState<'operations' | 'infrastructure'>('operations');
  const [selectedPotId, setSelectedPotId] = useState<string | null>(null);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [requestData, setRequestData] = useState<RequestData>({
    method: 'BREW',
    orderId: '',
    drink: '' as any, // Will be derived from pot
    modifiers: [],
    potId: ''
  });

  // Auto-select first pot if only one exists
  useEffect(() => {
    if (gameState.pots.length === 1 && !requestData.potId) {
      setRequestData(prev => ({ ...prev, potId: gameState.pots[0].id }));
    }
  }, [gameState.pots]);

  const [minigame, setMinigame] = useState<{ active: boolean; progress: number; target: number; orderId: string; potId: string } | null>(null);
  const [daySummary, setDaySummary] = useState<{ active: boolean; completed: number; failed: number; earned: number } | null>(null);
  const statsRef = useRef({ completed: 0, failed: 0, earned: 0 });

  // --- Day Cycle ---
  useEffect(() => {
    if (daySummary?.active) return;

    const interval = setInterval(() => {
      setDaySummary({
        active: true,
        completed: statsRef.current.completed,
        failed: statsRef.current.failed,
        earned: statsRef.current.earned
      });
      statsRef.current = { completed: 0, failed: 0, earned: 0 };
      // Reset syslog and orders after each day
      setGameState(prev => ({ ...prev, syslog: [], orders: [] }));
    }, 300000); // 5 minutes
    return () => clearInterval(interval);
  }, [daySummary?.active]);

  const completeBrew = (orderId: string, potId: string, quality: number) => {
    const order = gameState.orders.find(o => o.id === orderId);
    const pot = gameState.pots.find(p => p.id === potId);
    if (!order || !pot) return;

    const reward = Math.floor(order.value * quality);
    const bonus = quality > 1.1 ? Math.floor(reward * 0.2) : 0;
    
    // Set status for animation
    setGameState(prev => ({
      ...prev,
      orders: prev.orders.map(o => o.id === orderId ? { ...o, status: 'completed' } : o)
    }));

    setTimeout(() => {
      setGameState(prev => ({
        ...prev,
        money: prev.money + reward + bonus,
        orders: prev.orders.filter(o => o.id !== orderId),
        pots: prev.pots.map(p => p.id === potId ? { ...p, state: 'Idle', load: 0 } : p)
      }));
      statsRef.current.completed++;
      statsRef.current.earned += (reward + bonus);
      addFeedback('success', `Order Completed: +$${reward}${bonus > 0 ? ` (+$${bonus} BONUS)` : ''}`);
      addLog('response', `200 OK: Order ${orderId} completed. Earned $${reward}${bonus > 0 ? ` + $${bonus} bonus` : ''}. Quality: ${(quality * 100).toFixed(0)}%`);
    }, 1000); // Show animation for 1s
  };

  // --- Autocomplete Logic ---
  const getSuggestions = (field: keyof RequestData) => {
    switch (field) {
      case 'method': return METHODS;
      case 'drink': return DRINK_TYPES;
      case 'potId': return gameState.pots.map(p => p.id);
      case 'modifiers': return MODIFIERS;
      default: return [];
    }
  };
  const addLog = useCallback((type: LogEntry['type'], message: string) => {
    setGameState(prev => ({
      ...prev,
      syslog: [
        { id: Math.random().toString(), timestamp: prev.currentTime, type, message },
        ...prev.syslog.slice(0, 99) // Increased log history
      ]
    }));
  }, []);

  const addFeedback = useCallback((type: 'success' | 'error' | 'virus' | 'expired', message: string) => {
    const id = Math.random().toString();
    setFeedback(prev => [...prev, { id, type, message }]);
    setTimeout(() => {
      setFeedback(prev => prev.filter(f => f.id !== id));
    }, 4000);
    
    if (type !== 'expired') {
      addLog(type === 'success' ? 'response' : 'error', message);
    }
  }, [addLog]);

  // --- Game Loop ---
  useEffect(() => {
    if (daySummary?.active || !gameStarted) return;

    const interval = setInterval(() => {
      setGameState(prev => {
        const now = Date.now();
        
        // Generate new orders (Only for available pots)
        const availableDrinks = Array.from(new Set(prev.pots.flatMap(p => p.supportedDrinks))) as DrinkType[];
        
        let newOrders = [...prev.orders];
        // Halved spawn speed (0.0125 instead of 0.025)
        // Adjusted for 100ms tick: 0.0125 * 10 = 0.125 chance per second
        if (Math.random() < 0.0125 && newOrders.length < 5) {
          newOrders.push(generateOrder(now, availableDrinks));
        }

        // Expire orders
        const nowSec = Math.floor(now / 1000);
        const expiredOrders = newOrders.filter(o => !o.status && o.expiresAt < nowSec);
        
        if (expiredOrders.length > 0) {
          statsRef.current.failed += expiredOrders.length;
          expiredOrders.forEach(o => {
            addFeedback('expired', `Order ${o.id} Expired`);
            addLog('error', `Order ${o.id} Expired`);
          });
          
          // Set status for animation
          newOrders = newOrders.map(o => 
            expiredOrders.some(eo => eo.id === o.id) ? { ...o, status: 'expired' } : o
          );

          // Schedule removal
          setTimeout(() => {
            setGameState(prev => ({
              ...prev,
              orders: prev.orders.filter(o => !expiredOrders.some(eo => eo.id === o.id))
            }));
          }, 1000);
        }

        // Update pot states (brewing progress)
        // Progress was 1% per second.
        // Now +0.1 every 100ms (1% per second).
        const updatedPots = prev.pots.map(pot => {
          if (pot.state === 'Brewing') {
            return { ...pot, load: Math.min(100, pot.load + 0.1) };
          }
          return pot;
        });

        return {
          ...prev,
          currentTime: now,
          orders: newOrders,
          pots: updatedPots
        };
      });
    }, 100)

    return () => clearInterval(interval);
  }, [daySummary?.active, gameStarted]);

  // --- Actions ---

  const handleUpgradePot = (type: 'speed' | 'slots' | 'rename') => {
    if (!selectedPotId) return;
    
    if (type === 'rename') {
      const newName = prompt("Enter new name for pot:");
      if (!newName) return;
      setGameState(prev => ({
        ...prev,
        pots: prev.pots.map(p => p.id === selectedPotId ? { ...p, name: newName } : p)
      }));
      addLog('system', `Renamed ${selectedPotId} to ${newName}`);
      return;
    }

    const cost = type === 'speed' ? UPGRADE_COSTS.BREW_SPEED : UPGRADE_COSTS.SLOTS;
    if (gameState.money < cost) return;

    setGameState(prev => ({
      ...prev,
      money: prev.money - cost,
      pots: prev.pots.map(p => {
        if (p.id === selectedPotId) {
          return {
            ...p,
            brewSpeed: type === 'speed' ? Math.max(1000, p.brewSpeed - 500) : p.brewSpeed,
            slots: type === 'slots' ? p.slots + 1 : p.slots
          };
        }
        return p;
      })
    }));
    addLog('system', `Upgraded ${selectedPotId} ${type}. Cost: $${cost}`);
  };

  const handleProvisionHardware = () => {
    const template = (window as any).selectedPotTemplate || POT_TEMPLATES[0];
    const totalCost = UPGRADE_COSTS.NEW_POT + template.cost;
    
    if (gameState.money < totalCost) {
      addLog('error', `Insufficient funds to provision ${template.drink} node. Need $${totalCost}`);
      return;
    }

    const typeCount = gameState.pots.filter(p => p.supportedDrinks.includes(template.drink as DrinkType)).length;
    const newId = `${template.drink.toLowerCase()}-${String(typeCount + 1).padStart(2, '0')}`;
    
    // Grid-based positioning
    const potsPerRow = 3;
    const rowIndex = Math.floor(gameState.pots.length / potsPerRow);
    const colIndex = gameState.pots.length % potsPerRow;
    const newPosition = { 
      x: 25 + (colIndex * 25), 
      y: 40 + (rowIndex * 20) 
    };

    const newPot: CoffeePot = {
      id: newId,
      name: `${template.drink.toLowerCase()}`,
      state: 'Idle',
      brewSpeed: template.speed,
      slots: 1,
      activeJobs: 0,
      reliability: 0.9,
      supportedDrinks: [template.drink],
      load: 0,
      isInfected: false,
      infectionCooldownUntil: 0,
      position: newPosition,
      lastCheckedAt: 0,
      rewardMult: template.rewardMult
    };

    setGameState(prev => ({
      ...prev,
      money: prev.money - totalCost,
      pots: [...prev.pots, newPot]
    }));
    addLog('system', `Provisioned ${template.drink} hardware: ${newId}. Cost: $${totalCost}`);
  };

  const handleUnlockAI = () => {
    if (gameState.money < UPGRADE_COSTS.AI_ASSISTANT) return;
    setGameState(prev => ({
      ...prev,
      money: prev.money - UPGRADE_COSTS.AI_ASSISTANT,
      aiAssistantLevel: prev.aiAssistantLevel + 1
    }));
    addLog('system', `AI Assistant v${gameState.aiAssistantLevel + 1} initialized. Automation active.`);
  };

  // --- AI Assistant Logic ---
  const aiIntervalRef = useRef<NodeJS.Timeout | null>(null);
  
  useEffect(() => {
    if (gameState.aiAssistantLevel === 0 || daySummary?.active) {
      if (aiIntervalRef.current) clearInterval(aiIntervalRef.current);
      return;
    }

    if (aiIntervalRef.current) clearInterval(aiIntervalRef.current);

    aiIntervalRef.current = setInterval(() => {
      setGameState(prev => {
        const availableOrders = prev.orders.filter(o => !o.isBeingHandledByAI && !o.brewingInPotId && !o.status);
        if (availableOrders.length === 0) return prev;
        
        // AI can pick any available order, not just the first one
        const order = availableOrders[Math.floor(Math.random() * availableOrders.length)];
        const idlePot = prev.pots.find(p => p.state === 'Idle' && p.supportedDrinks.includes(order.drink));
        
        if (idlePot) {
          const hallucinate = Math.random() > (0.6 + (prev.aiAssistantLevel * 0.1));
          
          if (hallucinate) {
            // We'll log this in a separate effect or by using a ref for addLog
            return prev;
          }

          // Start Brewing
          const updatedPots = prev.pots.map(p => p.id === idlePot.id ? { ...p, state: 'Brewing' as PotState, load: 0 } : p);
          const updatedOrders = prev.orders.map(o => o.id === order.id ? { ...o, isBeingHandledByAI: true, brewingInPotId: idlePot.id } : o);
          
          // Trigger completion
          const reward = Math.floor(order.value * 1.0);
          setTimeout(() => {
            setGameState(p2 => ({
              ...p2,
              money: p2.money + reward,
              orders: p2.orders.map(o => o.id === order.id ? { ...o, status: 'completed' as const } : o),
              pots: p2.pots.map(p => p.id === idlePot.id ? { ...p, state: 'Idle' as PotState, load: 0 } : p)
            }));

            setTimeout(() => {
              setGameState(p3 => ({
                ...p3,
                orders: p3.orders.filter(o => o.id !== order.id)
              }));
            }, 1000);

            statsRef.current.completed++;
            statsRef.current.earned += reward;
          }, idlePot.brewSpeed);

          return { ...prev, pots: updatedPots, orders: updatedOrders };
        }
        return prev;
      });
    }, 10000 / gameState.aiAssistantLevel);

    return () => {
      if (aiIntervalRef.current) clearInterval(aiIntervalRef.current);
    };
  }, [gameState.aiAssistantLevel, daySummary?.active]);

  // --- Teapot Virus Logic ---
  useEffect(() => {
    if (daySummary?.active) return;

    const interval = setInterval(() => {
      if (Math.random() < 0.05) {
        setGameState(prev => {
          const eligiblePots = prev.pots.filter(p => !p.isInfected && p.infectionCooldownUntil < prev.currentTime);
          if (eligiblePots.length === 0) return prev;
          
          const potToInfect = eligiblePots[Math.floor(Math.random() * eligiblePots.length)];
          
          // addLog('error', `SECURITY ALERT: ${potToInfect.id} infected with TEAPOT_VIRUS.v418`);
    addFeedback('virus', `virus detected: ${potToInfect.id}`);
    addLog('error', `security alert: virus detected on ${potToInfect.id}. potential data corruption.`);
    return {
      ...prev,
      pots: prev.pots.map(p => p.id === potToInfect.id ? { ...p, isInfected: true, state: 'Teapot' } : p)
    };
  });
}
}, 15000);
    return () => clearInterval(interval);
  }, [daySummary?.active]);

  const handleRepairPot = (potId: string) => {
    const pot = gameState.pots.find(p => p.id === potId);
    if (!pot) return;

    const cost = 50;
    if (gameState.money < cost) return;
    setGameState(prev => ({
      ...prev,
      money: prev.money - cost,
      pots: prev.pots.map(p => p.id === potId ? { 
        ...p, 
        isInfected: false, 
        state: 'Idle',
        infectionCooldownUntil: prev.currentTime + 300000 // 5 game minutes cooldown
      } : p)
    }));
    addFeedback('success', `Virus Purged from ${potId}`);
    addLog('system', `Repaired ${potId}. Virus purged. Cost: $${cost}`);
  };

  const handleSendRequest = () => {
    const { method, drink, modifiers, potId } = requestData;
    const pot = gameState.pots.find(p => p.id === potId);
    
    // Format request in HTCPCP style
    const protocolRequest = `${method} coffee://pot.local/${potId} HTCPCP/1.0\nAccept-Additions: ${modifiers.join(', ') || 'None'}\nContent-Type: message/coffeepot\n\nstart`;
    
    addLog('request', protocolRequest);

    if (!pot) {
      addLog('error', `503 Service Unavailable: Pot ${potId} not found.`);
      return;
    }

    if (method === 'GET') {
      setGameState(prev => ({
        ...prev,
        pots: prev.pots.map(p => p.id === potId ? { ...p, lastCheckedAt: prev.currentTime } : p)
      }));
      const infectionStatus = pot.isInfected ? " [WARNING: TEAPOT_VIRUS DETECTED]" : " [STATUS: SECURE]";
      addLog('response', `200 OK: ${pot.name} - State: ${pot.state}, Load: ${pot.load}%${infectionStatus}`);
      return;
    }

    if (method === 'WHEN') {
      if (minigame) {
        handleWhenMinigame(minigame.progress);
      } else {
        addFeedback('error', 'No active pour');
        addLog('error', `400 Bad Request: No active pour to stop.`);
      }
      return;
    }

    if (pot.isInfected) {
      addLog('error', `418 I'm a teapot: ${pot.id} refuses to brew coffee.`);
      return;
    }

    if (method === 'PROPFIND') {
      addLog('response', `200 OK: Capabilities: ${pot.supportedDrinks.join(', ')}`);
      return;
    }

    if (method === 'BREW') {
      const potDrink = pot.supportedDrinks[0];
      const cleanModifiers = modifiers.filter(m => m.trim() !== '').map(m => m.toLowerCase());
      
      const matchingOrder = gameState.orders.find(o => 
        !o.brewingInPotId && !o.status &&
        o.drink.toLowerCase() === potDrink.toLowerCase() && 
        o.modifiers.length === cleanModifiers.length &&
        o.modifiers.every(m => cleanModifiers.includes(m.toLowerCase()))
      );

      // Enforce order sequence: only the first order can be processed
      if (gameState.orders.length > 0 && matchingOrder?.id !== gameState.orders[0].id) {
        addLog('error', `403 Forbidden: Requests must follow intake sequence. Process ${gameState.orders[0].id} first.`);
        return;
      }

      if (!matchingOrder) {
        addFeedback('error', 'No matching order');
        addLog('error', `400 Bad Request: No pending order matches ${potDrink} with current modifiers.`);
        return;
      }

      if (pot.state !== 'Idle') {
        addLog('error', `503 Service Unavailable: Pot ${pot.id} is busy.`);
        return;
      }

      addFeedback('success', 'BREW Request Sent');
      // Start Brewing
      setGameState(prev => ({
        ...prev,
        pots: prev.pots.map(p => p.id === potId ? { ...p, state: 'Brewing', load: 0 } : p),
        orders: prev.orders.map(o => o.id === matchingOrder.id ? { ...o, brewingInPotId: potId } : o)
      }));

      const brewTime = pot.brewSpeed;

      if (modifiers.includes('Milk')) {
        setMinigame({
          active: true,
          progress: 0,
          target: 70 + Math.random() * 20,
          orderId: matchingOrder.id,
          potId
        });
      } else {
        setTimeout(() => {
          completeBrew(matchingOrder.id, potId, 1);
        }, brewTime);
      }
    }
  };

  const handleWhenMinigame = (stopAt: number) => {
    if (!minigame) return;
    const diff = Math.abs(stopAt - minigame.target);
    let quality = 0;
    
    if (diff < 5) quality = 1.2; // Perfect
    else if (diff < 15) quality = 1.0; // Good
    else if (diff < 30) quality = 0.7; // Okay
    else quality = 0.4; // Poor

    if (stopAt > minigame.target + 10) {
      addLog('error', `408 Timeout: Milk overflow in ${minigame.potId}!`);
      quality = 0.1;
    }

    completeBrew(minigame.orderId, minigame.potId, quality);
    setMinigame(null);
  };

  // --- Render Helpers ---

  const selectedOrder = gameState.orders.length > 0 ? gameState.orders[0] : null;
  const selectedPot = gameState.pots.find(p => p.id === selectedPotId);

  return (
    <div className="game-container">
      {/* Start Menu Overlay */}
      <AnimatePresence>
        {!gameStarted && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'absolute',
              inset: 0,
              background: '#050505',
              zIndex: 1000,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: 'var(--font-mono)',
              color: 'var(--fg-accent)'
            }}
          >
            <div style={{ fontSize: '24px', marginBottom: '20px', fontWeight: 'bold' }}>BREWOPS v1.0.6</div>
            <pre style={{ fontSize: '10px', marginBottom: '40px', opacity: 0.7 }}>{COFFEE_ASCII}</pre>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '18px' }}>
              <span>$</span>
              <input 
                autoFocus
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={cliInput}
                onChange={e => setCliInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && cliInput.trim().toLowerCase() === 'brewops start') {
                    setGameStarted(true);
                    setTutorialStep(0);
                  }
                }}
                placeholder="type: brewops start"
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: 'var(--fg)',
                  width: '300px',
                  fontSize: '18px',
                  fontFamily: 'inherit'
                }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tutorial Overlay */}
      <AnimatePresence>
        {tutorialStep !== null && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(0,0,0,0.5)',
              zIndex: 900,
              pointerEvents: 'none'
            }}
          >
            <div style={{ 
              position: 'absolute', 
              top: '50%', 
              left: '50%', 
              transform: 'translate(-50%, -50%)',
              background: 'var(--surface)',
              border: '1px solid var(--fg-accent)',
              padding: '24px',
              width: '350px',
              pointerEvents: 'auto'
            }}>
              <h3 style={{ color: 'var(--fg-accent)', marginBottom: '12px', textTransform: 'lowercase' }}>
                // tutorial: step {tutorialStep + 1}
              </h3>
              <p style={{ fontSize: '14px', marginBottom: '20px', lineHeight: '1.5' }}>
                {TUTORIAL_STEPS[tutorialStep].text}
              </p>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <button 
                  onClick={() => setTutorialStep(null)}
                  style={{ fontSize: '12px', background: 'transparent', border: 'none', color: 'var(--fg-dim)' }}
                >
                  skip tour
                </button>
                <button 
                  onClick={() => {
                    if (tutorialStep < TUTORIAL_STEPS.length - 1) {
                      setTutorialStep(tutorialStep + 1);
                    } else {
                      setTutorialStep(null);
                    }
                  }}
                  style={{ fontSize: '12px', padding: '4px 12px' }}
                >
                  {tutorialStep < TUTORIAL_STEPS.length - 1 ? 'next' : 'finish'}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header / Top Bar */}
      <header className="terminal-header">
        htcpcp datacenter v1.0.6
      </header>

      {/* Main Content Area */}
      <main className="main-content" style={{ display: 'flex', flexDirection: 'column', position: 'relative' }}>
        {/* Visual Feedback Overlays */}
        <div style={{ position: 'absolute', top: '20px', right: '20px', zIndex: 500, display: 'flex', flexDirection: 'column', gap: '10px', pointerEvents: 'none' }}>
          <AnimatePresence>
            {feedback.map(f => (
              <motion.div
                key={f.id}
                initial={{ opacity: 0, x: 50 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.5 }}
                style={{
                  padding: '10px 20px',
                  background: f.type === 'success' ? '#8fb28f22' : f.type === 'error' ? '#cc939322' : f.type === 'virus' ? '#ff00ff22' : '#f0dfaf22',
                  border: `1px solid ${f.type === 'success' ? 'var(--fg-accent)' : f.type === 'error' ? 'var(--fg-error)' : f.type === 'virus' ? '#ff00ff' : 'var(--fg-warn)'}`,
                  color: f.type === 'success' ? 'var(--fg-accent)' : f.type === 'error' ? 'var(--fg-error)' : f.type === 'virus' ? '#ff00ff' : 'var(--fg-warn)',
                  fontSize: '12px',
                  fontFamily: 'var(--font-mono)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  backdropFilter: 'blur(4px)',
                  textTransform: 'lowercase'
                }}
              >
                {f.type === 'success' && <CheckCircle2 size={14} />}
                {f.type === 'error' && <AlertTriangle size={14} />}
                {f.type === 'virus' && <ShieldAlert size={14} />}
                {f.type === 'expired' && <Clock size={14} />}
                {f.message.toLowerCase()}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        <div className="tab-bar">
          <div className={`tab ${activeTab === 'operations' ? 'active' : ''}`} onClick={() => setActiveTab('operations')} style={{ position: 'relative' }}>
            general
            {activeTab === 'operations' && <motion.div layoutId="activeTab" style={{ position: 'absolute', bottom: -1, left: 0, right: 0, height: 2, background: 'var(--fg-accent)' }} />}
          </div>
          <span className="tab-separator">|</span>
          <div className={`tab ${activeTab === 'infrastructure' ? 'active' : ''}`} onClick={() => setActiveTab('infrastructure')} style={{ position: 'relative' }}>
            infrastructure
            {activeTab === 'infrastructure' && <motion.div layoutId="activeTab" style={{ position: 'absolute', bottom: -1, left: 0, right: 0, height: 2, background: 'var(--fg-accent)' }} />}
          </div>
          <div style={{ flex: 1 }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '12px', color: 'var(--fg-dim)' }}>
            <span>balance: <span style={{ color: 'var(--fg-accent)' }}>${gameState.money.toFixed(2)}</span></span>
            <span>time: {new Date(gameState.currentTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
        </div>

        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          {activeTab === 'operations' ? (
            <>
              {/* Left: Orders */}
              <section className="terminal-window" style={{ flex: 1, borderRight: '1px solid var(--border)' }}>
                <div className="terminal-header">order intake</div>
                <div className="scroll-area" style={{ padding: '12px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {gameState.orders.length === 0 && <div style={{ opacity: 0.5, fontSize: '12px', textTransform: 'lowercase' }}>waiting for incoming requests...</div>}
                    {gameState.orders.map((order, index) => {
                      const nowSec = Math.floor(gameState.currentTime / 1000);
                      const remainingSec = order.expiresAt - nowSec;
                      const totalSec = order.expiresAt - order.receivedAt;
                      const progress = Math.max(0, Math.min(100, (remainingSec / totalSec) * 100));
                      const isLowTime = progress < 20 && !order.status;
                      const isFirst = index === 0;

                      return (
                        <motion.div 
                          key={order.id}
                          layout
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ 
                            opacity: isFirst ? 1 : 0.4, 
                            x: 0,
                            scale: isFirst ? 1 : 0.95,
                            filter: isFirst ? 'none' : 'brightness(0.6)'
                          }}
                          exit={{ opacity: 0, scale: 0.8 }}
                          className={isLowTime ? 'shake' : ''}
                          style={{
                            padding: '12px',
                            border: isFirst ? '1px solid var(--fg-accent)' : '1px solid var(--border)',
                            background: isFirst ? 'var(--surface-alt)' : 'transparent',
                            cursor: 'default',
                            fontSize: '14px',
                            position: 'relative',
                            overflow: 'hidden',
                            pointerEvents: isFirst ? 'auto' : 'none'
                          }}
                        >
                          <AnimatePresence>
                            {order.status === 'completed' && (
                              <motion.div 
                                initial={{ opacity: 0, scale: 0.5 }}
                                animate={{ opacity: 1, scale: 1.2 }}
                                style={{ position: 'absolute', inset: 0, background: 'rgba(0,255,0,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10 }}
                              >
                                <CheckCircle2 size={48} color="var(--fg)" />
                              </motion.div>
                            )}
                            {order.status === 'expired' && (
                              <motion.div 
                                initial={{ opacity: 0, scale: 0.5 }}
                                animate={{ opacity: 1, scale: 1.2 }}
                                style={{ position: 'absolute', inset: 0, background: 'rgba(255,0,0,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10 }}
                              >
                                <XCircle size={48} color="var(--fg-error)" />
                              </motion.div>
                            )}
                          </AnimatePresence>

                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ fontWeight: 'bold' }}>{order.id}</span>
                              {!order.status && order.isBeingHandledByAI && <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}><Bot size={14} color="var(--fg)" title="AI Assistant Handling" /></motion.div>}
                              {!order.status && order.brewingInPotId && <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2, ease: "linear" }}><Coffee size={14} color="var(--fg-warn)" title={`Brewing in ${order.brewingInPotId}`} /></motion.div>}
                            </div>
                            <span style={{ color: 'var(--fg-warn)' }}>${order.value.toFixed(2)}</span>
                          </div>
                          <div style={{ opacity: 0.7, marginTop: '4px', fontSize: '13px' }}>
                            {order.naturalLanguage.split(' ').map((word, i) => {
                              const isKeyword = DRINK_TYPES.some(d => d.toLowerCase() === word.replace(/[.,!?]/g, '').toLowerCase()) || 
                                              MODIFIERS.some(m => m.toLowerCase() === word.replace(/[.,!?]/g, '').toLowerCase());
                              return (
                                <span key={i} style={{ color: isKeyword ? 'var(--fg-accent)' : 'inherit', fontWeight: isKeyword ? 'bold' : 'normal' }}>
                                  {word}{' '}
                                </span>
                              );
                            })}
                          </div>
                          <div style={{ fontSize: '11px', marginTop: '8px', color: 'var(--fg-dim)' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span>expires in: {Math.max(0, remainingSec)}s</span>
                              </div>
                              <div style={{ height: '4px', background: 'var(--border)', width: '100%', position: 'relative' }}>
                                <div 
                                  style={{ 
                                    position: 'absolute', 
                                    left: 0, 
                                    top: 0, 
                                    bottom: 0, 
                                    width: `${progress}%`, 
                                    background: progress < 20 ? 'var(--fg-error)' : 'var(--fg-accent)',
                                    transition: 'width 0.1s linear'
                                  }} 
                                />
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Right: Request Builder */}
              <section className="terminal-window" style={{ flex: 1 }}>
                <div className="terminal-header">request builder</div>
                <div className="scroll-area" style={{ padding: '12px' }}>
                  {minigame ? (
                    <div className="swagger-section" style={{ border: '1px solid var(--border)', background: 'var(--surface)' }}>
                      <div className="swagger-op" style={{ background: 'var(--fg-accent)', color: 'var(--bg)' }}>
                        <span className="swagger-method when" style={{ background: 'var(--bg)', color: 'var(--fg-accent)' }}>WHEN</span>
                        <span style={{ fontSize: '12px', textTransform: 'lowercase' }}>/coffee/{minigame.potId}/when</span>
                      </div>
                      <div className="swagger-details" style={{ padding: '16px' }}>
                        <div style={{ fontSize: '13px', color: 'var(--fg)', fontWeight: 'bold', textTransform: 'lowercase', marginBottom: '8px' }}>milk pour protocol</div>
                        <div style={{ fontSize: '12px', opacity: 0.7, marginBottom: '12px' }}>[status: timing_critical] target: <span style={{ color: 'var(--fg-warn)' }}>{minigame.target.toFixed(0)}%</span></div>
                        
                        <div className="progress-container" style={{ height: '24px', marginBottom: '12px' }}>
                          <div 
                            className="progress-fill" 
                            style={{ width: `${minigame.progress}%`, background: minigame.progress > minigame.target + 5 ? 'var(--fg-error)' : 'var(--fg-accent)' }} 
                          />
                          <div style={{ position: 'absolute', left: `${minigame.target}%`, top: 0, bottom: 0, width: '2px', background: 'white' }} />
                        </div>
                        
                        <div className="ascii-progress" style={{ fontSize: '13px', marginBottom: '16px' }}>
                          {getAsciiProgress(minigame.progress, 25)}
                        </div>

                        <button 
                          onClick={() => handleWhenMinigame(minigame.progress)}
                          className="swagger-execute"
                          style={{ background: 'var(--fg-error)', width: '100%' }}
                        >
                          execute: stop pouring
                        </button>
                        <MinigameTicker onTick={(p) => setMinigame(prev => prev ? { ...prev, progress: p } : null)} />
                      </div>
                    </div>
                  ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {METHODS.filter(m => m !== 'WHEN').map(m => {
                          const isOpen = requestData.method === m;
                          return (
                            <div key={m} className="swagger-section">
                              <div className={`swagger-op`} onClick={() => setRequestData({ ...requestData, method: m })}>
                                <span className={`swagger-method ${m.toLowerCase()}`}>{m}</span>
                                <span style={{ fontSize: '12px', opacity: 0.8, textTransform: 'lowercase' }}>
                                  {requestData.potId ? `/coffee/${requestData.potId}/${m.toLowerCase()}` : `/coffee/node/${m.toLowerCase()}`}
                                </span>
                              </div>
                              {isOpen && (
                                <div className="swagger-details">
                                  <div className="swagger-param-row">
                                    <span className="swagger-param-label">target_node</span>
                                    <select 
                                      value={requestData.potId} 
                                      onChange={(e) => setRequestData({ ...requestData, potId: e.target.value })}
                                      style={{ fontSize: '12px', padding: '2px 4px' }}
                                    >
                                      {gameState.pots.map(p => (
                                        <option key={p.id} value={p.id}>{p.id} ({p.state.toLowerCase()})</option>
                                      ))}
                                    </select>
                                  </div>

                                  {m === 'BREW' && (
                                    <div style={{ marginTop: '8px' }}>
                                      <span className="swagger-param-label">accept-additions</span>
                                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '4px', marginTop: '4px' }}>
                                        {MODIFIERS.map(mod => {
                                          const isActive = requestData.modifiers.includes(mod);
                                          return (
                                            <button 
                                              key={mod}
                                              onClick={() => setRequestData(prev => ({
                                                ...prev,
                                                modifiers: isActive ? prev.modifiers.filter(x => x !== mod) : [...prev.modifiers, mod]
                                              }))}
                                              style={{ 
                                                fontSize: '12px', 
                                                padding: '4px',
                                                background: isActive ? 'var(--fg-accent)' : 'var(--surface)',
                                                color: isActive ? 'var(--bg)' : 'var(--fg)'
                                              }}
                                            >
                                              {mod.toLowerCase()}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}

                                  <button onClick={handleSendRequest} className="swagger-execute">
                                    send request
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                  )}
                </div>
              </section>
            </>
          ) : (
            <>
              {/* Left: Topology */}
              <section className="terminal-window" style={{ flex: 2, borderRight: '1px solid var(--border)', position: 'relative' }}>
                <div className="terminal-header">network topology</div>
                <div style={{ flex: 1, background: '#050505', position: 'relative' }}>
                  <svg width="100%" height="100%" style={{ position: 'absolute' }}>
                    {/* Connections from Player to Pots */}
                    {gameState.pots.map(pot => (
                      <line 
                        key={`player-${pot.id}`}
                        x1="50%" y1="15%"
                        x2={`${pot.position.x}%`} y2={`${pot.position.y}%`}
                        stroke="var(--fg-dim)"
                        strokeWidth="1"
                        opacity="0.3"
                      />
                    ))}

                    {/* Player Node */}
                    <g transform="translate(0, 0)" style={{ transform: 'translate(50%, 15%)' }}>
                      <rect x="-35" y="-15" width="70" height="30" fill="var(--surface)" stroke="var(--fg-accent)" strokeWidth="1" />
                      <text textAnchor="middle" dy=".3em" style={{ fill: 'var(--fg)', fontSize: '11px', textTransform: 'lowercase' }}>client</text>
                    </g>

                    {/* Pot Nodes */}
                    {gameState.pots.map(pot => (
                      <g 
                        key={pot.id} 
                        transform="translate(0, 0)"
                        style={{ transform: `translate(${pot.position.x}%, ${pot.position.y}%)`, cursor: 'pointer' }}
                        onClick={() => setSelectedPotId(pot.id)}
                      >
                        <circle 
                          r="18" 
                          fill={pot.state === 'Brewing' ? 'var(--fg-accent)' : pot.state === 'Teapot' ? 'var(--fg-error)' : 'var(--surface)'} 
                          stroke={pot.state === 'Brewing' ? 'var(--fg-accent)' : pot.state === 'Teapot' ? 'var(--fg-error)' : selectedPotId === pot.id ? 'var(--fg)' : 'var(--border)'}
                          strokeWidth="2"
                        />
                        <text y="32" textAnchor="middle" style={{ fill: pot.state === 'Brewing' ? 'var(--fg-accent)' : pot.state === 'Teapot' ? 'var(--fg-error)' : 'var(--fg-dim)', fontSize: '11px', textTransform: 'lowercase', fontWeight: 'bold' }}>{pot.id}</text>
                      </g>
                    ))}
                  </svg>
                </div>
              </section>

              {/* Right: Inspector & Upgrades */}
              <section className="terminal-window" style={{ flex: 1 }}>
                <div className="terminal-header">infrastructure management</div>
                <div className="scroll-area" style={{ padding: '12px' }}>
                  {/* Pot Inspector */}
                  {selectedPot ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                          <span style={{ fontSize: '14px', color: 'var(--fg)', fontWeight: 'bold' }}>{selectedPot.id}:</span>
                          {isRenaming ? (
                            <input 
                              autoFocus
                              value={renameValue}
                              onChange={e => setRenameValue(e.target.value.toLowerCase())}
                              onKeyDown={e => {
                                if (e.key === 'Enter') {
                                  setGameState(prev => ({
                                    ...prev,
                                    pots: prev.pots.map(p => p.id === selectedPotId ? { ...p, name: renameValue } : p)
                                  }));
                                  setIsRenaming(false);
                                  addLog('system', `renamed ${selectedPotId} to ${renameValue}`);
                                } else if (e.key === 'Escape') {
                                  setIsRenaming(false);
                                }
                              }}
                              onBlur={() => setIsRenaming(false)}
                              style={{ fontSize: '14px', padding: '0 4px', height: '20px', width: '150px' }}
                            />
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <h2 style={{ fontSize: '14px', color: 'var(--fg)', textTransform: 'lowercase' }}>{selectedPot.name}</h2>
                              <Pencil 
                                size={12} 
                                style={{ cursor: 'pointer', opacity: 0.5 }} 
                                onClick={() => {
                                  setRenameValue(selectedPot.name);
                                  setIsRenaming(true);
                                }}
                              />
                            </div>
                          )}
                        </div>
                        <div style={{ fontSize: '12px', opacity: 0.7, textTransform: 'lowercase' }}>type: {selectedPot.supportedDrinks.join(', ')}</div>
                        <div style={{ fontSize: '12px', opacity: 0.7, textTransform: 'lowercase' }}>state: {selectedPot.state.toLowerCase()}</div>
                        <div style={{ fontSize: '12px', opacity: 0.7, textTransform: 'lowercase' }}>reliability: {(selectedPot.reliability * 100).toFixed(0)}%</div>
                        <div style={{ fontSize: '12px', opacity: 0.7, textTransform: 'lowercase' }}>brew_speed: {selectedPot.brewSpeed}ms</div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <button onClick={() => handleUpgradePot('speed')} disabled={gameState.money < UPGRADE_COSTS.BREW_SPEED} style={{ fontSize: '12px', textAlign: 'left' }}>
                          upgrade speed [${UPGRADE_COSTS.BREW_SPEED}]
                        </button>
                        <button onClick={() => handleUpgradePot('slots')} disabled={gameState.money < UPGRADE_COSTS.SLOTS} style={{ fontSize: '12px', textAlign: 'left' }}>
                          add slot [${UPGRADE_COSTS.SLOTS}]
                        </button>
                        <button onClick={() => handleRepairPot(selectedPot.id)} disabled={gameState.money < 50} style={{ fontSize: '12px', color: selectedPot.isInfected ? 'var(--fg-error)' : 'var(--fg)', textAlign: 'left' }}>
                          security analysis [$50]
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ opacity: 0.5, fontSize: '12px', marginBottom: '24px', textTransform: 'lowercase' }}>select node to inspect</div>
                  )}

                  {/* System Upgrades */}
                  <div style={{ borderTop: '1px solid var(--border)', paddingTop: '16px' }}>
                    <div style={{ marginBottom: '16px' }}>
                      <h3 style={{ fontSize: '13px', marginBottom: '8px', textTransform: 'lowercase', color: 'var(--fg-accent)' }}>// hardware provisioning</h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <label style={{ fontSize: '11px', textTransform: 'lowercase', opacity: 0.7 }}>select hardware template</label>
                          <select 
                            onChange={e => {
                              const template = POT_TEMPLATES.find(t => t.drink === e.target.value);
                              (window as any).selectedPotTemplate = template;
                            }}
                            style={{ fontSize: '12px', textTransform: 'lowercase' }}
                          >
                            {POT_TEMPLATES.map(t => (
                              <option key={t.drink} value={t.drink}>
                                {t.drink.toLowerCase()} node (${UPGRADE_COSTS.NEW_POT + t.cost})
                              </option>
                            ))}
                          </select>
                        </div>
                        <button onClick={handleProvisionHardware} style={{ fontSize: '12px', textAlign: 'left' }}>
                          provision selected pot
                        </button>
                      </div>
                    </div>

                    <div style={{ borderTop: '1px solid var(--surface)', paddingTop: '12px' }}>
                      <h3 style={{ fontSize: '13px', marginBottom: '8px', textTransform: 'lowercase', color: 'var(--fg-link)' }}>// ai services</h3>
                      <button onClick={handleUnlockAI} disabled={gameState.money < UPGRADE_COSTS.AI_ASSISTANT} style={{ fontSize: '12px', textAlign: 'left', width: '100%' }}>
                        {gameState.aiAssistantLevel === 0 ? 'unlock ai automation' : 'upgrade ai'} [${UPGRADE_COSTS.AI_ASSISTANT}]
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>

        {/* Overlays */}
        <AnimatePresence>
          {daySummary && daySummary.active && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(0,0,0,0.8)',
                zIndex: 200,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
                      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', padding: '32px', width: '400px' }}>
                <h2 style={{ color: 'var(--fg)', marginBottom: '16px', textAlign: 'center', textTransform: 'lowercase' }}>// cycle performance report</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px', textTransform: 'lowercase' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>completed requests</span>
                    <span>{daySummary.completed}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>failed requests</span>
                    <span>{daySummary.failed}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>revenue generated</span>
                    <span style={{ color: 'var(--fg-warn)' }}>${daySummary.earned}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>efficiency rating</span>
                    <span style={{ fontWeight: 'bold' }}>{daySummary.completed > 10 ? 'a+' : daySummary.completed > 5 ? 'b' : 'c'}</span>
                  </div>
                </div>
                <button 
                  onClick={() => setDaySummary(null)}
                  style={{ width: '100%', padding: '12px', textTransform: 'lowercase' }}
                >
                  initialize next cycle
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Panel: Syslog */}
      <footer className="terminal-window" style={{ height: '200px', borderTop: '1px solid var(--border)' }}>
        <div className="terminal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <TerminalIcon size={14} />
            <span style={{ textTransform: 'lowercase' }}>system log</span>
          </div>
        </div>
        <div className="scroll-area" style={{ flex: 1, padding: '8px', fontSize: '13px', background: '#050505' }}>
          {gameState.syslog.map((log, index) => {
            const isRequest = log.type === 'request';
            const nextLog = gameState.syslog[index - 1]; // Syslog is reversed (newest first), so index-1 is "newer" but logically we want to see if this request has a response
            // Actually, newest is at index 0. 
            // If index is i, index+1 is the one that came BEFORE it.
            // If log[i] is response, log[i+1] might be the request.
            const prevLog = gameState.syslog[index + 1];
            const isResponseToPrev = log.type === 'response' && prevLog?.type === 'request';

            return (
              <div key={log.id} style={{ 
                marginBottom: isResponseToPrev ? '8px' : '2px', 
                display: 'flex', 
                gap: '8px',
                paddingLeft: isResponseToPrev ? '12px' : '0',
                borderLeft: isResponseToPrev ? '2px solid var(--border)' : 'none',
                marginTop: isResponseToPrev ? '-2px' : '0'
              }}>
                <span style={{ opacity: 0.4 }}>[{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}]</span>
                <span style={{ 
                  color: log.type === 'error' ? 'var(--fg-error)' : 
                         log.type === 'request' ? 'var(--fg-warn)' : 
                         log.type === 'response' ? 'var(--fg)' : 'var(--fg-dim)',
                  textTransform: 'lowercase'
                }}>
                  {log.type}: {log.message}
                </span>
              </div>
            );
          })}
          <div className="cursor" />
        </div>
      </footer>
    </div>
  );
}

// --- Helper Component for Minigame Ticker ---
function MinigameTicker({ onTick }: { onTick: (p: number) => void }) {
  const onTickRef = useRef(onTick);
  onTickRef.current = onTick;

  useEffect(() => {
    let p = 0;
    const interval = setInterval(() => {
      p += 1.5;
      onTickRef.current(p);
      if (p >= 100) clearInterval(interval);
    }, 50);
    return () => clearInterval(interval);
  }, []);
  return null;
}

