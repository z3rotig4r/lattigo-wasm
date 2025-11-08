#!/bin/bash

# Simple HTTP server for testing Wasm module

PORT=8080

echo "🚀 Starting HTTP server on port $PORT..."
echo "📂 Serving files from: $(pwd)"
echo ""
echo "🌐 Open in browser:"
echo "   http://localhost:$PORT/test.html"
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

# Python 3를 사용한 간단한 HTTP 서버
python3 -m http.server $PORT
