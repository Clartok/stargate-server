const WebSocket = require("ws");

const PORT = process.env.PORT || 8080;
const wss = new WebSocket.Server({ port: PORT });

console.clear();
console.log("\x1b[37m%s\x1b[0m", "-----------------------------------------------------------");
console.log("\x1b[35m%s\x1b[0m", "   PORTAL NETWORK INTERFACE - CORE SYSTEM v4.2            ");
console.log("\x1b[37m%s\x1b[0m", "-----------------------------------------------------------");
console.log("   STATUS: INITIALIZING QUANTUM LINK...");
console.log("   DECODING ANCIENT PROTOCOLS... [OK]");
console.log("   SYNCING DIMENSIONAL ANCHORS... [OK]");
console.log("\x1b[32m%s\x1b[0m", `   LISTENING ON PORT: ${PORT}`);
console.log("\x1b[37m%s\x1b[0m", "-----------------------------------------------------------");
console.log("   Awaiting connection from External Units...");

let portalClient = null;
let dmClient = null;
const dhdClients = new Set();

/**
 * DEFINERTE ADRESSER (7 symboler hver)
 */
const VALID_ADDRESSES = [
    [2, 31, 6, 10, 19, 7, 33],      // Sword Coast 
    [2, 3, 18, 16, 25, 29, 9],      // Star Wars Old Republic
    [32, 3, 21, 10, 17, 30, 34],    // Wheel of Time 
    [32, 26, 6, 10, 12, 30, 34],    // LOTR 
    [32, 31, 6, 10, 24, 5, 20],     // Warhammer 
    [22, 3, 18, 23, 25, 30, 9],     // Paranoia 
    [22, 1, 18, 16, 25, 30, 9],     // Doctor Who 
    [2, 1, 21, 10, 19, 7, 34],      // Dragon Age 
    [32, 8, 21, 10, 12, 7, 34]      // The Far West
];

// Sjekker om adressen fra DHD matcher en i lista
function isAddressValid(sentAddress) {
    return VALID_ADDRESSES.some(validAddr => {
        return validAddr.length === sentAddress.length &&
               validAddr.every((val, index) => val === sentAddress[index]);
    });
}

wss.on("connection", (ws) => {
    console.log("System: Ny enhet forsøker å koble til...");

    ws.on("message", (message) => {
        let data;
        try {
            data = JSON.parse(message);
        } catch (e) {
            console.error("Ugyldig JSON mottatt");
            return;
        }

        // 1. REGISTRERING AV ROLLER
        if (data.type === "register") {
            if (data.role === "portal") {
                portalClient = ws;
                console.log("STGATE: Portal-skjerm registrert og klar.");
            } else if (data.role === "dhd") {
                dhdClients.add(ws);
                console.log("STGATE: DHD-enhet registrert.");
            } else if (data.role === "dm") {
                dmClient = ws;
                console.log("STGATE: DM-kontrollpanel registrert.");
            }
            return;
        }

        // 2. SYMBOL-TRYKK (Sendes til Portal OG DM)
        if (data.type === "symbol") {
            const msg = JSON.stringify({ type: "symbol", value: data.value });
            if (portalClient && portalClient.readyState === WebSocket.OPEN) portalClient.send(msg);
            if (dmClient && dmClient.readyState === WebSocket.OPEN) dmClient.send(msg);
        }

        // 3. UNDO (Sendes til Portal OG DM)
        if (data.type === "undo") {
            const msg = JSON.stringify({ type: "undo" });
            if (portalClient && portalClient.readyState === WebSocket.OPEN) portalClient.send(msg);
            if (dmClient && dmClient.readyState === WebSocket.OPEN) dmClient.send(msg);
        }

        // 4. DIAL (Sjekk adresse og oppdater status på alle enheter)
        if (data.type === "dial") {
            console.log("DHD: Forsøker å diale:", data.address);
            const success = isAddressValid(data.address);
            const statusMsg = JSON.stringify({ type: "dial", status: success ? "success" : "error" });
            
            if (portalClient) portalClient.send(statusMsg);
            if (dmClient) dmClient.send(statusMsg);

            // Ved feil: Automatisk reset etter 1.5 sekunder
            if (!success) {
                setTimeout(() => {
                    const resetMsg = JSON.stringify({ type: "reset" });
                    if (portalClient) portalClient.send(resetMsg);
                    if (dmClient) dmClient.send(resetMsg);
                    dhdClients.forEach(c => c.send(resetMsg));
                }, 1500);
            }
        }

        // 5. GLOBAL RESET (Fra DM-knapp eller feilsituasjon)
        if (data.type === "reset") {
            console.log("SYSTEM: Global reset utført fra DM-panel.");
            const resetMsg = JSON.stringify({ type: "reset" });

            // Send til Portal
            if (portalClient && portalClient.readyState === WebSocket.OPEN) {
                portalClient.send(resetMsg);
            }
            // Send til DM-panel
            if (dmClient && dmClient.readyState === WebSocket.OPEN) {
                dmClient.send(resetMsg);
            }
            // Send til alle DHD-er
            dhdClients.forEach(client => {
                if (client.readyState === WebSocket.OPEN) {
                    client.send(resetMsg);
                }
            });
        }
    });

    // Håndter frakobling
    ws.on("close", () => {
        if (ws === portalClient) {
            portalClient = null;
            console.log("Portal koblet fra.");
        }
        if (ws === dmClient) {
            dmClient = null;
            console.log("DM-panel koblet fra.");
        }
        dhdClients.delete(ws);
    });
});

// Feilhåndtering for å hindre kræsj
process.on('uncaughtException', (err) => {
    console.error('ALVORLIG SYSTEMFEIL:', err);
});