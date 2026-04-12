#!/bin/bash
# Start both backend and frontend dev servers

echo "Starting Aramaic Dictionary Lookup App..."
echo ""

# Check dependencies
if [ ! -d "backend/node_modules" ]; then
  echo "Installing backend dependencies..."
  npm install --prefix backend
fi

if [ ! -d "frontend/node_modules" ]; then
  echo "Installing frontend dependencies..."
  npm install --prefix frontend
fi

echo ""
echo "Backend proxy → http://localhost:3001"
echo "Frontend app  → http://localhost:5173"
echo ""
echo "Open on your phone: http://YOUR_IP:5173"
echo "  (find your IP with: ip addr show | grep 'inet ')"
echo ""

# Start backend in background
npm --prefix backend start &
BACKEND_PID=$!

# Start frontend (blocks)
npm --prefix frontend run dev

# Kill backend on exit
kill $BACKEND_PID 2>/dev/null
