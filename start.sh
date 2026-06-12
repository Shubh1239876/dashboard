#!/bin/bash
# ============================================
#  PETRODESK Intelligence Terminal — Launcher
#  Run: bash start.sh
# ============================================

echo ""
echo "  ============================================="
echo "   PETRODESK Intelligence Terminal"
echo "   Starting Backend + Frontend..."
echo "  ============================================="
echo ""

# --- Start Backend ---
echo "[1/2] Starting Backend on http://localhost:8000 ..."
cd "$(dirname "$0")/backend"
python main.py &
BACKEND_PID=$!

sleep 3

# --- Start Frontend ---
echo "[2/2] Starting Frontend on http://localhost:5173 ..."
cd "$(dirname "$0")/frontend"
npm run dev &
FRONTEND_PID=$!

sleep 3
echo ""
echo "  Dashboard: http://localhost:5173"
echo "  Backend:   http://localhost:8000/docs"
echo ""
echo "  Press Ctrl+C to stop both servers."

# --- Cleanup on exit ---
trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" SIGINT SIGTERM
wait
