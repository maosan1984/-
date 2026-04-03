#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 3 ]; then
  echo "Usage: $0 <cloudbase-binary> <env-id> <project-path>"
  exit 1
fi

installPath="$1"
envId="$2"
projectPath="$3"

functions=(
  generateReply
  createRealtimeAsrSession
  textToSpeech
  speechToText
  battleProfile
)

for functionName in "${functions[@]}"; do
  "${installPath}" cloud functions deploy \
    --e "${envId}" \
    --n "${functionName}" \
    --r \
    --project "${projectPath}"
done
