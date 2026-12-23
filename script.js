/**
 * Pet Data Model and Logic Engine
 */

class VirtualPet {
    constructor() {
        this.STORAGE_KEY = 'tamapals_save_data_v1';
        this.resetDefaults();
    }

    resetDefaults() {
        this.name = 'Mimi';
        this.stage = 'egg'; // 'egg', 'baby', 'teen', 'adult'
        this.eggClicks = 0;
        this.eggClicksNeeded = 5;

        // Core Status Stats (0 - 100)
        this.hunger = 80;
        this.happiness = 80;
        this.energy = 90;
        this.hygiene = 85;

        // Progression
        this.level = 1;
        this.xp = 0;
        this.xpNeeded = 100;
        this.coins = 120;

        // States
        this.isSleeping = false;
        this.isSick = false;
        this.hasPoop = false;
        this.equippedHat = null;
        this.skinColor = 'pink'; // 'pink', 'blue', 'yellow', 'green'

        // Inventory
        this.inventory = {
            apple: 3,
            milk: 2,
            cake: 1,
            medicine: 2
        };

        // Purchased items
        this.unlockedHats = [];
        this.unlockedSkins = ['pink'];

        // Lifetime records
        this.createdAt = Date.now();
        this.lastSaved = Date.now();
        this.totalFed = 0;
        this.totalGames = 0;
        this.totalCleaned = 0;
    }

    // Load from local storage
    load() {
        try {
            const raw = localStorage.getItem(this.STORAGE_KEY);
            if (raw) {
                const data = JSON.parse(raw);
                Object.assign(this, data);
                this.calculateOfflineProgress();
                return true;
            }
        } catch (e) {
            console.error('Gagal memuat save game:', e);
        }
        return false;
    }

    // Save to local storage
    save() {
        try {
            this.lastSaved = Date.now();
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this));
        } catch (e) {
            console.error('Gagal menyimpan game:', e);
        }
    }

    // Reset entire game
    reset() {
        localStorage.removeItem(this.STORAGE_KEY);
        this.resetDefaults();
        this.save();
    }

    // Calculate time pet was offline to decay stats fairly (capped to 6 hours max penalty)
    calculateOfflineProgress() {
        const now = Date.now();
        const secondsOffline = Math.min((now - (this.lastSaved || now)) / 1000, 6 * 3600);

        if (secondsOffline > 60 && this.stage !== 'egg') {
            const cycles = Math.floor(secondsOffline / 60); // decay calculated per minute offline

            if (this.isSleeping) {
                this.energy = Math.min(100, this.energy + cycles * 3);
                this.hunger = Math.max(10, this.hunger - cycles * 0.4);
                if (this.energy >= 100) this.isSleeping = false;
            } else {
                this.hunger = Math.max(5, this.hunger - cycles * 0.8);
                this.happiness = Math.max(5, this.happiness - cycles * 0.6);
                this.energy = Math.max(5, this.energy - cycles * 0.5);
                this.hygiene = Math.max(5, this.hygiene - cycles * 0.4);
            }

            if (this.hygiene < 40 && Math.random() < 0.6) {
                this.hasPoop = true;
            }
            if (this.hunger < 20 || this.hygiene < 20) {
                this.isSick = true;
            }
        }
    }

    // Game loop tick (invoked every 3 seconds)
    tick() {
        if (this.stage === 'egg') return;

        if (this.isSleeping) {
            // Restore energy while sleeping
            this.energy = Math.min(100, this.energy + 3);
            this.hunger = Math.max(0, this.hunger - 0.2);
            this.happiness = Math.max(0, this.happiness - 0.1);

            // Auto wake up if full energy
            if (this.energy >= 100) {
                this.isSleeping = false;
            }
        } else {
            // Natural awake decay
            this.hunger = Math.max(0, this.hunger - 0.6);
            this.happiness = Math.max(0, this.happiness - 0.4);
            this.energy = Math.max(0, this.energy - 0.35);
            this.hygiene = Math.max(0, this.hygiene - 0.3);

            // Chance to poop if dirty and not already pooped
            if (this.hygiene < 45 && !this.hasPoop && Math.random() < 0.08) {
                this.hasPoop = true;
            }

            // Chance of sickness if neglected
            if ((this.hunger <= 15 || this.hygiene <= 20) && !this.isSick && Math.random() < 0.1) {
                this.isSick = true;
            }
        }

        // Periodic small save
        this.save();
    }

    // Tap egg to hatch
    tapEgg() {
        if (this.stage !== 'egg') return false;
        this.eggClicks++;
        if (this.eggClicks >= this.eggClicksNeeded) {
            this.stage = 'baby';
            this.gainXP(50);
            return 'hatched';
        }
        return 'wiggled';
    }

    // Add XP and handle leveling up
    gainXP(amount) {
        this.xp += amount;
        let leveledUp = false;

        while (this.xp >= this.xpNeeded) {
            this.xp -= this.xpNeeded;
            this.level++;
            this.xpNeeded = Math.floor(100 * Math.pow(1.25, this.level - 1));
            this.coins += 25 * this.level;
            leveledUp = true;
            this.checkEvolution();
        }

        this.save();
        return leveledUp;
    }

    // Evolution criteria
    checkEvolution() {
        const oldStage = this.stage;
        if (this.stage === 'egg' && this.level >= 2) {
            this.stage = 'baby';
        } else if (this.stage === 'baby' && this.level >= 4) {
            this.stage = 'teen';
        } else if (this.stage === 'teen' && this.level >= 8) {
            this.stage = 'adult';
        }
        return this.stage !== oldStage;
    }

    // Action: Feed
    feed(foodId, foodInfo) {
        if (this.isSleeping) return { success: false, reason: 'Pet sedang tidur!' };
        if (this.hunger >= 100) return { success: false, reason: 'Pet sudah kenyang sekali!' };
        if (!this.inventory[foodId] || this.inventory[foodId] <= 0) {
            return { success: false, reason: 'Stok makanan habis di inventori!' };
        }

        this.inventory[foodId]--;
        this.hunger = Math.min(100, this.hunger + (foodInfo.hungerBoost || 20));
        this.happiness = Math.min(100, this.happiness + (foodInfo.happyBoost || 5));
        this.totalFed++;
        this.gainXP(15);
        this.save();

        return { success: true };
    }

    // Action: Clean / Bath
    clean() {
        if (this.isSleeping) return { success: false, reason: 'Bangunkan pet dulu sebelum mandi!' };
        if (this.hygiene >= 100 && !this.hasPoop) {
            return { success: false, reason: 'Pet sudah bersih dan wangi!' };
        }

        this.hygiene = 100;
        this.hasPoop = false;
        this.happiness = Math.min(100, this.happiness + 15);
        this.totalCleaned++;
        this.gainXP(15);
        this.save();

        return { success: true };
    }

    // Action: Toggle Sleep
    toggleSleep() {
        if (this.isSleeping) {
            this.isSleeping = false;
            this.save();
            return { sleeping: false };
        } else {
            this.isSleeping = true;
            this.save();
            return { sleeping: true };
        }
    }

    // Action: Petting / Touch
    petTouch() {
        if (this.stage === 'egg') return this.tapEgg();
        if (this.isSleeping) return false;

        this.happiness = Math.min(100, this.happiness + 3);
        this.gainXP(2);
        this.save();
        return true;
    }

    // Action: Give Medicine
    cure() {
        if (!this.isSick) {
            return { success: false, reason: 'Pet sehat walafiat, tidak butuh obat!' };
        }
        if (!this.inventory.medicine || this.inventory.medicine <= 0) {
            return { success: false, reason: 'Kamu tidak memiliki obat! Beli di Toko.' };
        }

        this.inventory.medicine--;
        this.isSick = false;
        this.happiness = Math.min(100, this.happiness + 20);
        this.gainXP(20);
        this.save();
        return { success: true };
    }

    // Get current pet mood
    getMood() {
        if (this.stage === 'egg') return 'egg';
        if (this.isSleeping) return 'sleep';
        if (this.isSick) return 'sick';
        if (this.hunger < 25) return 'hungry';
        if (this.hygiene < 30 || this.hasPoop) return 'dirty';
        if (this.energy < 20) return 'tired';
        if (this.happiness < 30) return 'sad';
        if (this.happiness > 70 && this.hunger > 60) return 'happy';
        return 'normal';
    }

    // Dynamic dialogue speech based on state
    getDialogue() {
        if (this.stage === 'egg') {
            const remaining = this.eggClicksNeeded - this.eggClicks;
            return remaining === 1 ? 'Telur mulai retak! Ketuk sekali lagi! 🐣' : `Ketuk telur untuk menetaskannya! (${this.eggClicks}/${this.eggClicksNeeded}) ✨`;
        }
        if (this.isSleeping) return 'Zzz... zzz... pet sedang bermimpi indah 🌙';
        if (this.isSick) return 'Uhuk... badanku panas dan lemas, butuh obat 💊';
        if (this.hasPoop) return 'Ih kotor! Tolong bersihkan tempatku dan mandikan aku 💩🛁';
        if (this.hunger < 20) return 'Perutku keroncongan... beri aku makan dong! 🍎';
        if (this.energy < 20) return 'Hoammm... mataku berat, ayo tidur 🥱';
        if (this.happiness < 30) return 'Aku bosan... ayo main game bersama! 🎮';
        if (this.happiness >= 85) return 'Aku senang sekali punya teman sebaik kamu! ❤️✨';
        return 'Halo! Hari ini menyenangkan sekali bersamamu! 😊';
    }

    // Get age in readable days/hours
    getAgeString() {
        const diffMs = Date.now() - this.createdAt;
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffDays = Math.floor(diffHours / 24);

        if (diffDays >= 1) {
            return `${diffDays} hari`;
        } else if (diffHours >= 1) {
            return `${diffHours} jam`;
        } else {
            const diffMin = Math.max(1, Math.floor(diffMs / (1000 * 60)));
            return `${diffMin} menit`;
        }
    }
}
