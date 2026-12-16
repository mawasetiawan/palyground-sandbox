# Playground Sandbox — LAN tanpa Firebase
1. Download / clone repository sandbox after merge, extract to a folder. Install Python 3.10+ (no pip packages).
2. Double-click start-sandbox-lan.bat (or run python sandbox_lan.py). Allow Windows Firewall on **Private networks only**.
3. Host opens http://localhost:8090, enters player name, presses Host LAN and types access code displayed by server.
4. Other devices on same Wi-Fi open printed http://HOST-IP:8090, enter name, press Join LAN, use same code, choose host room and Ready.
5. Host Console: edit GLB/animation/class, save Local or GitHub using PAT, then Update Scenario. Local GIS is served to LAN peers; no Firebase admin needed. All participants must be able to load assets. GitHub uploads need internet; use localhost on host. On first use pinned Three.js downloads into host cache; internet needed for missing files, no promise of full offline on cold cache.
6. Stop server with Ctrl+C. Keep server private, no port forwarding. Do not use on untrusted/public Wi-Fi. Room data is temporary; save maps explicitly. Cloud admin/dependency cleanup still separate.
