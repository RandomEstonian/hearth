@echo off
title Hearth - Family Calendar & Dog Tracker
cd /d "%~dp0"
echo Starting Hearth Family Hub...
start "" http://localhost:5175
npm.cmd run dev
