# IPL Cricket League 2026 - Application Guide

## How to Use

### 1. **Open the Application**
- Open `index.html` in your web browser
- The application is a single-page app that runs entirely in your browser

### 2. **Dashboard**
- Click "Dashboard" button or the section header link
- View total matches completed (0-90)
- See navigation to all sections
- Use "Reset League" button to clear all data (with confirmation)

### 3. **Match Entry** (Add Match Details)
- Click "Match Entry" from navigation
- **Select a Match**: Choose a match from the dropdown (1-90)
- **Enter Scoring Data**: For each player:
  - Enter **Runs** scored
  - Enter **Balls** faced
- Click **"Save Match"** button to save the match data
- After saving, match totals appear
- Use **"Back to Dashboard"** button to return to home

### 4. **Points Table**
- Automatically updates after each match is saved
- Shows teams sorted by:
  - **Points** (descending) - Win=2 points, Tie=1 point
  - **NRR** (Net Run Rate) as tiebreaker
- Displays: Team, Matches Played, Points, NRR

### 5. **Orange Cap**
- Shows top individual scorers across all matches
- Ranked by total runs
- Displays: Player name, team, runs, balls, average

### 6. **Playoffs**
- Locked until all 90 matches are completed
- Once unlocked, displays:
  - **Qualifier 1**: 1st vs 2nd
  - **Eliminator**: 3rd vs 4th
  - **Qualifier 2**: Winner Q1 vs Winner Eliminator
  - **Final**: Winner Q1 vs Winner Q2/Eliminator

## Data Storage

- All data is saved in your browser's **LocalStorage**
- Data persists across browser sessions
- Use "Reset League" to clear all data

## Teams & Players

**Teams** (10 total):
1. Chennai Super Kings
2. Mumbai Indians
3. Royal Challengers Bangalore
4. Kolkata Knight Riders
5. Rajasthan Royals
6. Delhi Capitals
7. Punjab Kings
8. Sunrisers Hyderabad
9. Lucknow Super Giants
10. Gujarat Titans

Each team has 5 fixed players for this league.

## Tips

- ✓ Click on match number in dropdown - it shows a checkmark when saved
- ✓ Matches need at least one run to be saved (validation prevents empty matches)
- ✓ NRR automatically calculated based on performance
- ✓ Data updates instantly when you save a match
- ✓ Use browser's developer console (F12) for debugging if needed

## System Requirements

- Modern web browser (Chrome, Firefox, Edge, Safari)
- JavaScript enabled
- LocalStorage support enabled

## Features

✅ 90-match fixture list  
✅ Automatic batting order shuffling per match  
✅ Live points table with NRR calculation  
✅ Orange Cap tracking  
✅ Playoff bracket system  
✅ Data persistence  
✅ Responsive design (works on mobile)  
✅ Error handling and validation
