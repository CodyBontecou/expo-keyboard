#!/bin/bash
# Run this script to set up EAS credentials with App Store Connect API Key
# Usage: ./setup_credentials.sh

cd /home/exedev/voice-keyboard

echo "Starting EAS credential setup..."
echo ""
echo "When prompted:"
echo "  1. Select 'development' profile"
echo "  2. Answer 'n' (No) to 'Do you want to log in to your Apple account?'"
echo "  3. Follow prompts to enter API key details:"
echo "     - Key Path: /home/exedev/AuthKey_7ZLQ98Z2PK.p8"
echo "     - Key ID: 7ZLQ98Z2PK"
echo "     - Issuer ID: 6c3b3640-c6bf-40a9-b6e5-57cda2c7776e"
echo ""
echo "Press Enter to continue..."
read

npx eas credentials --platform ios
