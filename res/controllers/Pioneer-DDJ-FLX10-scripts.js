// Pioneer DDJ-FLX10 Controller Mapping for Mixxx
// Mixxx Upgrades Edition - Enhanced with all patches
// Version: 1.0.0

// ============================================
// CONTROLLER STATE
// ============================================

var DDJFLX10 = {};

// Deck states
DDJFLX10.decks = {
    1: { active: true, channel: "[Channel1]", group: 0 },
    2: { active: true, channel: "[Channel2]", group: 0 },
    3: { active: false, channel: "[Channel3]", group: 1 },
    4: { active: false, channel: "[Channel4]", group: 1 }
};

// Current deck assignments for each side
DDJFLX10.leftDeck = 1;
DDJFLX10.rightDeck = 2;

// Jog wheel state
DDJFLX10.jogState = {
    1: { touching: false, scratch: false, lastTick: 0 },
    2: { touching: false, scratch: false, lastTick: 0 }
};

// BeatFX state
DDJFLX10.beatFX = {
    currentEffect: 0,
    beatDivision: 2, // 0=1/4, 1=1/2, 2=1, 3=2, 4=4
    channel: 1
};

// Constants
DDJFLX10.JOG_RESOLUTION = 2048; // Pulses per revolution
DDJFLX10.JOG_TICKS_PER_REV = 1480; // Measured ticks

// ============================================
// INITIALIZATION
// ============================================

DDJFLX10.init = function(id, debugging) {
    print("Mixxx Upgrades: Pioneer DDJ-FLX10 initializing...");
    
    // Initialize all decks
    for (var i = 1; i <= 4; i++) {
        DDJFLX10.initDeck(i);
    }
    
    // Connect to engine signals
    DDJFLX10.connectSignals();
    
    // Send initial LED states
    DDJFLX10.updateAllLEDs();
    
    // Set up 4-deck mode
    DDJFLX10.setup4DeckMode();
    
    print("Mixxx Upgrades: DDJ-FLX10 ready!");
};

DDJFLX10.shutdown = function() {
    print("Mixxx Upgrades: DDJ-FLX10 shutting down...");
    // Turn off all LEDs
    for (var i = 0; i < 0x7F; i++) {
        midi.sendShortMsg(0x90, i, 0x00);
    }
};

// ============================================
// DECK INITIALIZATION
// ============================================

DDJFLX10.initDeck = function(deckNum) {
    var deck = DDJFLX10.decks[deckNum];
    var channel = deck.channel;
    
    // Set up controls for this deck
    engine.setValue(channel, "rate_dir", -1); // Pitch fader direction
    
    print("Mixxx Upgrades: Initialized deck " + deckNum + " (" + channel + ")");
};

// ============================================
// SIGNAL CONNECTIONS
// ============================================

DDJFLX10.connectSignals = function() {
    // Connect play LED updates for all decks
    for (var i = 1; i <= 4; i++) {
        var channel = DDJFLX10.decks[i].channel;
        engine.connectControl(channel, "play", "DDJFLX10.playLED");
        engine.connectControl(channel, "cue_default", "DDJFLX10.cueLED");
        engine.connectControl(channel, "sync_enabled", "DDJFLX10.syncLED");
        engine.connectControl(channel, "hotcue_1_enabled", "DDJFLX10.hotcueLED");
    }
};

// ============================================
// LED HANDLERS
// ============================================

DDJFLX10.playLED = function(value, group, control) {
    var deckNum = DDJFLX10.getDeckFromChannel(group);
    var midiChannel = deckNum <= 2 ? deckNum - 1 : deckNum - 3;
    var status = 0x90 + midiChannel;
    midi.sendShortMsg(status, 0x0B, value ? 0x7F : 0x00);
};

DDJFLX10.cueLED = function(value, group, control) {
    var deckNum = DDJFLX10.getDeckFromChannel(group);
    var midiChannel = deckNum <= 2 ? deckNum - 1 : deckNum - 3;
    var status = 0x90 + midiChannel;
    midi.sendShortMsg(status, 0x0C, value ? 0x7F : 0x00);
};

DDJFLX10.syncLED = function(value, group, control) {
    var deckNum = DDJFLX10.getDeckFromChannel(group);
    var midiChannel = deckNum <= 2 ? deckNum - 1 : deckNum - 3;
    var status = 0x90 + midiChannel;
    midi.sendShortMsg(status, 0x0D, value ? 0x7F : 0x00);
};

DDJFLX10.hotcueLED = function(value, group, control) {
    var deckNum = DDJFLX10.getDeckFromChannel(group);
    var cueNum = parseInt(control.split("_")[1]);
    var midiChannel = deckNum <= 2 ? deckNum - 1 : deckNum - 3;
    var status = 0x90 + midiChannel;
    midi.sendShortMsg(status, 0x10 + cueNum - 1, value ? 0x7F : 0x00);
};

DDJFLX10.updateAllLEDs = function() {
    // Update all LEDs to current state
    for (var i = 1; i <= 4; i++) {
        var channel = DDJFLX10.decks[i].channel;
        DDJFLX10.playLED(engine.getValue(channel, "play"), channel, "play");
        DDJFLX10.cueLED(engine.getValue(channel, "cue_default"), channel, "cue_default");
        DDJFLX10.syncLED(engine.getValue(channel, "sync_enabled"), channel, "sync_enabled");
    }
};

// ============================================
// 4-DECK MODE
// ============================================

DDJFLX10.setup4DeckMode = function() {
    // Enable deck 3 and 4 controls
    print("Mixxx Upgrades: 4-deck mode enabled");
};

DDJFLX10.deckButton = function(channel, control, value, status, group) {
    if (value === 0) return; // Button release
    
    // Determine which deck button was pressed
    var buttonDeck = control === 0x40 ? 1 : 2; // Left or right deck select
    
    print("Mixxx Upgrades: Deck button " + buttonDeck + " pressed");
};

// ============================================
// JOG WHEEL HANDLING
// ============================================

DDJFLX10.jogTouch = function(channel, control, value, status, group) {
    var deckNum = DDJFLX10.getDeckFromStatus(status);
    var deck = DDJFLX10.decks[deckNum];
    
    DDJFLX10.jogState[deckNum].touching = (value > 0);
    
    if (value > 0) {
        // Jog wheel touched - enable scratching
        engine.scratchEnable(deckNum, DDJFLX10.JOG_RESOLUTION, 33.33, 1.0, 1.0, true);
    } else {
        // Jog wheel released - disable scratching
        engine.scratchDisable(deckNum);
    }
};

DDJFLX10.jogTurn = function(channel, control, value, status, group) {
    var deckNum = DDJFLX10.getDeckFromStatus(status);
    var deck = DDJFLX10.decks[deckNum];
    var deckChannel = deck.channel;
    
    // Convert value to signed
    var delta = value < 64 ? value : value - 128;
    
    if (DDJFLX10.jogState[deckNum].touching) {
        // Scratch mode
        engine.scratchTick(deckNum, delta);
    } else {
        // Nudge mode (pitch bend)
        var currentRate = engine.getValue(deckChannel, "rate");
        var nudgeAmount = delta * 0.0001;
        engine.setValue(deckChannel, "rate", currentRate + nudgeAmount);
    }
};

// ============================================
// BEATFX CONTROLS (with new Beat Divisions)
// ============================================

DDJFLX10.beatFXEnable = function(channel, control, value, status, group) {
    if (value === 0) return;
    
    var effectUnit = control === 0x30 ? 1 : 2;
    var currentDeck = effectUnit === 1 ? DDJFLX10.leftDeck : DDJFLX10.rightDeck;
    var deckChannel = DDJFLX10.decks[currentDeck].channel;
    
    // Toggle effect on/off for this deck
    var group = "[EffectRack1_EffectUnit" + effectUnit + "]";
    var current = engine.getValue(group, "group_" + deckChannel + "_enable");
    engine.setValue(group, "group_" + deckChannel + "_enable", !current);
    
    print("Mixxx Upgrades: BeatFX " + effectUnit + " toggled for deck " + currentDeck);
};

DDJFLX10.beatFXSelect = function(channel, control, value, status, group) {
    if (value === 0) return;
    
    var effectUnit = 1; // For now, just unit 1
    var group = "[EffectRack1_EffectUnit" + effectUnit + "]";
    
    if (control === 0x32) {
        // Previous effect
        engine.setValue(group, "prev_chain", 1);
    } else {
        // Next effect
        engine.setValue(group, "next_chain", 1);
    }
};

DDJFLX10.beatFXLevel = function(channel, control, value, status, group) {
    var effectUnit = 1;
    var group = "[EffectRack1_EffectUnit" + effectUnit + "]";
    
    // Convert MIDI 0-127 to 0.0-1.0
    var mix = value / 127.0;
    engine.setValue(group, "mix", mix);
};

// ============================================
// BEAT DIVISION CONTROL (New Pioneer-style)
// ============================================

DDJFLX10.beatDivisionKnob = function(channel, control, value, status, group) {
    // Map MIDI value to beat division
    // 0-25: 1/4, 26-50: 1/2, 51-75: 1, 76-100: 2, 101-127: 4
    var division;
    if (value < 26) division = 0;      // 1/4 beat
    else if (value < 51) division = 1; // 1/2 beat
    else if (value < 76) division = 2; // 1 beat
    else if (value < 101) division = 3; // 2 beats
    else division = 4;                  // 4 beats
    
    DDJFLX10.beatFX.beatDivision = division;
    
    // Update the echo effect's beat division parameter
    var effectGroup = "[EffectRack1_EffectUnit1_Effect1]";
    engine.setValue(effectGroup, "parameter2", division);
    
    print("Mixxx Upgrades: Beat division set to " + division);
};

// ============================================
// UTILITY FUNCTIONS
// ============================================

DDJFLX10.getDeckFromStatus = function(status) {
    var midiChannel = status & 0x0F;
    if (midiChannel === 0) return 1;
    if (midiChannel === 1) return 2;
    if (midiChannel === 2) return 3;
    return 4;
};

DDJFLX10.getDeckFromChannel = function(channel) {
    for (var i = 1; i <= 4; i++) {
        if (DDJFLX10.decks[i].channel === channel) {
            return i;
        }
    }
    return 1;
};

// ============================================
// BROWSE/LOAD CONTROLS
// ============================================

DDJFLX10.browseKnob = function(channel, control, value, status, group) {
    var delta = value < 64 ? value : value - 128;
    engine.setValue("[Library]", "MoveVertical", delta);
};

DDJFLX10.browsePush = function(channel, control, value, status, group) {
    if (value === 0) return;
    engine.setValue("[Library]", "GoToItem", 1);
};

DDJFLX10.loadDeck = function(channel, control, value, status, group) {
    if (value === 0) return;
    
    var deckNum = control === 0x22 ? DDJFLX10.leftDeck : DDJFLX10.rightDeck;
    var deckChannel = DDJFLX10.decks[deckNum].channel;
    
    engine.setValue(deckChannel, "LoadSelectedTrack", 1);
    print("Mixxx Upgrades: Loaded track to deck " + deckNum);
};

// ============================================
// SOFT TAKEOVER
// ============================================

DDJFLX10.pitchSlider = function(channel, control, value, status, group) {
    var deckNum = DDJFLX10.getDeckFromStatus(status);
    var deck = DDJFLX10.decks[deckNum];
    
    // Convert MIDI 0-127 to rate -1.0 to 1.0
    var rate = (value - 64) / 64.0;
    engine.setValue(deck.channel, "rate", rate);
};

DDJFLX10.volumeFader = function(channel, control, value, status, group) {
    var deckNum = DDJFLX10.getDeckFromStatus(status);
    var deck = DDJFLX10.decks[deckNum];
    
    var volume = value / 127.0;
    engine.setValue(deck.channel, "volume", volume);
};

DDJFLX10.eqKnob = function(channel, control, value, status, group) {
    var deckNum = DDJFLX10.getDeckFromStatus(status);
    var deck = DDJFLX10.decks[deckNum];
    var eqNum = control - 0x04 + 1; // 0x04=low, 0x05=mid, 0x06=high
    
    var eqGroup = "[EqualizerRack1_" + deck.channel + "_Effect1]";
    var eqValue = (value - 64) / 64.0; // -1.0 to 1.0
    
    engine.setValue(eqGroup, "parameter" + eqNum, eqValue);
};

// ============================================
// HOTCUE PADS
// ============================================

DDJFLX10.hotcueButton = function(channel, control, value, status, group) {
    var deckNum = DDJFLX10.getDeckFromStatus(status);
    var deck = DDJFLX10.decks[deckNum];
    var cueNum = control - 0x10 + 1; // 0x10=cue1, 0x11=cue2, etc
    
    if (value > 0) {
        // Button pressed
        engine.setValue(deck.channel, "hotcue_" + cueNum + "_activate", 1);
    } else {
        // Button released
        engine.setValue(deck.channel, "hotcue_" + cueNum + "_activate", 0);
    }
};

// ============================================
// TRANSPORT CONTROLS
// ============================================

DDJFLX10.playButton = function(channel, control, value, status, group) {
    if (value === 0) return;
    
    var deckNum = DDJFLX10.getDeckFromStatus(status);
    var deck = DDJFLX10.decks[deckNum];
    
    var current = engine.getValue(deck.channel, "play");
    engine.setValue(deck.channel, "play", !current);
};

DDJFLX10.cueButton = function(channel, control, value, status, group) {
    if (value === 0) return;
    
    var deckNum = DDJFLX10.getDeckFromStatus(status);
    var deck = DDJFLX10.decks[deckNum];
    
    engine.setValue(deck.channel, "cue_default", 1);
};

DDJFLX10.syncButton = function(channel, control, value, status, group) {
    if (value === 0) return;
    
    var deckNum = DDJFLX10.getDeckFromStatus(status);
    var deck = DDJFLX10.decks[deckNum];
    
    var current = engine.getValue(deck.channel, "sync_enabled");
    engine.setValue(deck.channel, "sync_enabled", !current);
};

// ============================================
// MIDI INPUT MAPPINGS
// ============================================

// The mapping above uses direct XML mappings
// Below are script-connected controls for advanced features

DDJFLX10.incomingData = function(data, length) {
    // Handle incoming MIDI data
    var status = data[0];
    var control = data[1];
    var value = data[2];
    
    // Route to appropriate handler
    // This is called for all unhandled MIDI messages
};
