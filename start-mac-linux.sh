#!/bin/sh
# Start Metro Shoes with Node.js (no install needed).
command -v node >/dev/null 2>&1 || { echo "Node.js is not installed: https://nodejs.org"; exit 1; }
node local-server.js
