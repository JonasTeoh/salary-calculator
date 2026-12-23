# 薪水计算机 (Salary Calculator)

A simple clock-in and salary app for elderly users. Big text, big buttons, Chinese / English.

## Features
- Clock in / clock out with a round clock to pick the time (AM / PM), with undo
- Hourly, overtime and holiday pay; overtime counts after the normal hours each day
- Add or edit records, including many dates at once; overlapping times are blocked
- Monthly report or any date range, as a list or a calendar, with how the pay is worked out
- Share the report as text, export to Excel (.csv), back up and restore (.json)
- Text size (5 levels) and language (English / 中文) settings

## Tech stack
React Native · Expo SDK 58 · TypeScript. All data stays on the phone (AsyncStorage).

## Run
```bash
npm install
npx expo start
```

## Build the APK (Windows)
```bash
powershell -ExecutionPolicy Bypass -File scripts\build-release.ps1
```
The APK is copied to `dist\salary-calculator.apk`. The build runs from a short-path mirror at `C:\sc` because the native build fails on long Windows paths; see the notes at the top of the script.
