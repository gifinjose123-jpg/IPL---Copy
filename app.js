// =============================================
// IPL Cricket League - Application Logic
// =============================================

// =============================================
// FIREBASE CONFIGURATION & INIT
// =============================================
// firebaseConfig is now loaded from firebase-config.js

// Initialize Firebase
try {
    firebase.initializeApp(firebaseConfig);
} catch (err) {
    if (!/already exists/.test(err.message)) {
        console.error('Firebase initialization error', err.stack);
    }
}
const db = firebase.firestore();
const auth = firebase.auth();

let isAdmin = false;

// Auth State Listener
auth.onAuthStateChanged(user => {
    if (user) {
        isAdmin = true;
        document.getElementById('adminLoginBtn').style.display = 'none';
        document.getElementById('adminLogoutBtn').style.display = 'block';
        // Show protected UI elements
        document.querySelectorAll('.admin-only').forEach(el => el.style.display = '');
        console.log("Admin logged in successfully.");
    } else {
        isAdmin = false;
        document.getElementById('adminLoginBtn').style.display = 'block';
        document.getElementById('adminLogoutBtn').style.display = 'none';
        // Hide protected UI elements
        document.querySelectorAll('.admin-only').forEach(el => el.style.display = 'none');
        
        // Return to dashboard if on protected route
        const activeSection = document.querySelector('.section.active');
        if (activeSection && (activeSection.id === 'match-entry' || activeSection.id === 'playoff-match-entry')) {
            if (typeof showSection === 'function') {
                showSection('dashboard');
            } else {
                document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
                document.getElementById('dashboard').classList.add('active');
            }
        }
        console.log("User is not logged in as Admin.");
    }
});

function openLoginModal() {
    document.getElementById('loginModal').style.display = 'flex';
    document.getElementById('loginError').textContent = '';
}

function closeLoginModal() {
    document.getElementById('loginModal').style.display = 'none';
}

function loginAdmin() {
    const email = document.getElementById('adminEmail').value;
    const password = document.getElementById('adminPassword').value;
    
    if (!email || !password) {
        document.getElementById('loginError').textContent = 'Please enter both email and password';
        return;
    }
    
    auth.signInWithEmailAndPassword(email, password)
        .then((userCredential) => {
            closeLoginModal();
            document.getElementById('adminEmail').value = '';
            document.getElementById('adminPassword').value = '';
        })
        .catch((error) => {
            document.getElementById('loginError').textContent = 'Invalid credentials. ' + error.message;
        });
}

function logoutAdmin() {
    auth.signOut().then(() => {
        console.log('Admin logged out');
    }).catch((error) => {
        console.error('Logout error', error);
    });
}

// =============================================
// DATA CONSTANTS
// =============================================

const TEAMS = [
    'Chennai Super Kings',
    'Mumbai Indians',
    'Royal Challengers Bangalore',
    'Kolkata Knight Riders',
    'Rajasthan Royals',
    'Delhi Capitals',
    'Punjab Kings',
    'Sunrisers Hyderabad',
    'Lucknow Super Giants',
    'Gujarat Titans'
];

const PLAYERS = {     
    'Chennai Super Kings': [
        'Sanju Samson',
        'Shivam Dube',
        'Ruturaj Gaikwad'
        
    ],
    'Mumbai Indians': [
        'Rohit Sharma',
        'Quinton de Kock',
        'Suryakumar Yadav'
    ],
    'Royal Challengers Bangalore': [
        'Virat Kohli',
        'Jithesh Sharma',
        'Phil Salt'
    ],
    'Kolkata Knight Riders': [
        'Finn Allen',
        'Sunil Narine',
        'Rinku Singh'
    ],
    'Rajasthan Royals': [
        'Yashasvi Jaiswal',
        'Vaibhav Suryavamshi',
        'Shimron Hetmeyer'
    ],
    'Delhi Capitals': [
        'Prithvi Shaw',
        'KL Rahul',
        'David Miller'
    ],
    'Punjab Kings': [
        'Shreyas Iyer',
        'Shashank Singh',
        'Marcus Stoinis'
    ],
    'Sunrisers Hyderabad': [
        'Travis Head',
        'Abhishek Sharma',
        'Ishan Kishan'
    ],
    'Lucknow Super Giants': [
        'Rishabh Pant',
        'Nicholas Pooran',
        'Mitchell Marsh'
    ],
    'Gujarat Titans': [
        'Shubman Gill',
        'Jos Buttler',
        'Sai Sudharsan'
    ]
};

// Match fixture list - 90 matches, round-robin style
let MATCH_FIXTURES = [];

// =============================================
// FIXTURE GENERATION
// =============================================

function generateMatchFixtures() {
    const fixtures = [];
    let matchNumber = 1;
    const teams = [...TEAMS]; // Create a copy to manipulate
    const n = teams.length;

    // Generate 2 complete round-robins (home and away)
    // Using standard round-robin tournament scheduling
    for (let leg = 0; leg < 2; leg++) {
        // Create a fresh copy for each leg
        const currentTeams = [...TEAMS];
        
        for (let round = 0; round < n - 1; round++) {
            // In each round, pair up teams
            for (let match = 0; match < Math.floor(n / 2); match++) {
                const teamA = currentTeams[match];
                const teamB = currentTeams[n - 1 - match];

                if (leg === 0) {
                    // First leg
                    fixtures.push({
                        matchNumber,
                        teamA,
                        teamB
                    });
                } else {
                    // Second leg - reverse the matchup (away match)
                    fixtures.push({
                        matchNumber,
                        teamA: teamB,
                        teamB: teamA
                    });
                }
                matchNumber++;
            }

            // Rotate teams for next round (keep first team fixed, rotate others)
            if (round < n - 2) {
                const temp = currentTeams[n - 1];
                for (let i = n - 1; i > 1; i--) {
                    currentTeams[i] = currentTeams[i - 1];
                }
                currentTeams[1] = temp;
            }
        }
    }

    return fixtures.slice(0, 90);
}

// =============================================
// GLOBAL STATE
// =============================================

let appState = {
    matches: [],
    teams: [],
    players: {},
    playoffMatches: [],
    currentMatchNumber: null,
    currentPlayoffMatchNumber: null
};
// Pagination for match summary
const MATCH_SUMMARY_PAGE_SIZE = 10;
appState.summaryPage = 1;

// Orange Cap sorting state
let orangeCapSort = {
    column: 'runs',
    direction: 'desc'
};

// Points Table sorting state
let pointsTableSort = {
    column: 'points',
    direction: 'desc'
};

// Team Stats Table sorting state
let teamStatsSort = {
    column: 'played',
    direction: 'desc'
};

// =============================================
// INITIALIZATION
// =============================================

function initApp() {
    console.log('Initializing IPL Cricket League App');

    if (MATCH_FIXTURES.length === 0) {
        MATCH_FIXTURES = generateMatchFixtures();
    }

    if (appState.matches.length === 0) {
        initializeData();
    }

    setupEventListeners();
    setupFirestoreListener();
}

function initializeData() {
    console.log('Initializing default data structures');
    
    // Verify all teams and their players are available
    TEAMS.forEach(team => {
        const players = getPlayersForTeam(team);
        console.log(`Team: ${team} - Players: ${players.join(', ')}`);
    });

    // Initialize matches
    appState.matches = MATCH_FIXTURES.map(fixture => ({
        matchNumber: fixture.matchNumber,
        teamA: fixture.teamA,
        teamB: fixture.teamB,
        teamABatters: getPlayersForTeam(fixture.teamA).map(name => ({
            name,
            runs: 0,
            balls: 0
        })),
        teamBBatters: getPlayersForTeam(fixture.teamB).map(name => ({
            name,
            runs: 0,
            balls: 0
        })),
        teamATotal: 0,
        teamBTotal: 0,
        saved: false,
        battingOrderA: [],
        battingOrderB: []
    }));

    // Initialize teams
    appState.teams = TEAMS.map(name => ({
        name,
        matchesPlayed: 0,
        wins: 0,
        losses: 0,
        ties: 0,
        points: 0,
        runsScored: 0,
        ballsFaced: 0,
        runsConceded: 0,
        ballsBowled: 0,
        nrr: 0,
        recentForm: []
    }));

    // Initialize players
    appState.players = {};
    TEAMS.forEach(team => {
        appState.players[team] = {};
        getPlayersForTeam(team).forEach(playerName => {
            appState.players[team][playerName] = {
                name: playerName,
                team,
                runs: 0,
                balls: 0,
                innings: 0
            };
        });
    });

    saveData();
}

function setupEventListeners() {
    // Navigation buttons
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
        });
    });
}

// =============================================
// TEAM & PLAYER DATA
// =============================================

function getPlayersForTeam(team) {
    const players = PLAYERS[team];
    if (!players || !Array.isArray(players)) {
        console.warn(`Players for team ${team} not found, using empty array`);
        return [];
    }
    return players;
}

// =============================================
// MATCH MANAGEMENT
// =============================================

function loadMatch(matchNumber) {
    if (!matchNumber || matchNumber < 1 || matchNumber > 90) {
        document.getElementById('matchDisplayArea').style.display = 'none';
        return;
    }

    appState.currentMatchNumber = matchNumber;
    const match = appState.matches[matchNumber - 1];

    if (!match) {
        console.error(`Match ${matchNumber} not found`);
        return;
    }

    // Generate batting orders if not already generated
    if (match.battingOrderA.length === 0) {
        generateBattingOrder(match);
    }

    renderMatchEntry(match);
    document.getElementById('matchDisplayArea').style.display = 'block';
}

function generateBattingOrder(match) {
    // Fisher-Yates shuffle for each team
    match.battingOrderA = shuffleArray([0, 1, 2, 3, 4]);
    match.battingOrderB = shuffleArray([0, 1, 2, 3, 4]);
    saveData().catch(e => console.error("Error saving batting order:", e));
}

function shuffleArray(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

function renderMatchEntry(match) {
    // Validate match data
    if (!match) {
        console.error('Match is null or undefined');
        return;
    }

    console.log('Rendering match:', match.matchNumber, match.teamA, 'vs', match.teamB);
    console.log('Team A batters:', match.teamABatters.map(b => b.name));
    console.log('Team B batters:', match.teamBBatters.map(b => b.name));

    // Update team names
    document.getElementById('teamAName').textContent = match.teamA || 'Team A';
    document.getElementById('teamBName').textContent = match.teamB || 'Team B';
    document.getElementById('teamATitle').textContent = `${match.teamA || 'Team A'} Batters`;
    document.getElementById('teamBTitle').textContent = `${match.teamB || 'Team B'} Batters`;

    // Validate batter data
    if (!Array.isArray(match.teamABatters) || match.teamABatters.length === 0) {
        console.warn('Team A batters data is invalid. Getting fresh players...');
        match.teamABatters = getPlayersForTeam(match.teamA).map(name => ({
            name,
            runs: 0,
            balls: 0
        }));
    }

    if (!Array.isArray(match.teamBBatters) || match.teamBBatters.length === 0) {
        console.warn('Team B batters data is invalid. Getting fresh players...');
        match.teamBBatters = getPlayersForTeam(match.teamB).map(name => ({
            name,
            runs: 0,
            balls: 0
        }));
    }

    // Render Team A batters in shuffled order
    // Ensure batting order is properly initialized
    if (!match.battingOrderA || match.battingOrderA.length === 0) {
        match.battingOrderA = [0, 1, 2, 3, 4];
    }
    if (!match.battingOrderB || match.battingOrderB.length === 0) {
        match.battingOrderB = [0, 1, 2, 3, 4];
    }
    
    const disabledAttr = !isAdmin ? 'disabled' : '';
    
    const teamABattersHTML = match.battingOrderA.map((battingIndex, displayIndex) => {
        const batter = match.teamABatters[battingIndex];
        if (!batter) {
            console.warn(`Batter at index ${battingIndex} not found for team A`);
            return '';
        }
        return `
            <tr>
                <td>${batter.name || `Player ${displayIndex + 1}`}</td>
                <td><input type="number" id="teamA_runs_${battingIndex}" value="${batter.runs || 0}" min="0" oninput="updateBatterData('A', ${battingIndex}, 'runs', this.value)" ${disabledAttr}></td>
                <td><input type="number" id="teamA_balls_${battingIndex}" value="${batter.balls || 0}" min="0" oninput="updateBatterData('A', ${battingIndex}, 'balls', this.value)" ${disabledAttr}></td>
            </tr>
        `;
    }).join('');
    document.getElementById('teamABatters').innerHTML = teamABattersHTML;

    // Render Team B batters in shuffled order
    const teamBBattersHTML = match.battingOrderB.map((battingIndex, displayIndex) => {
        const batter = match.teamBBatters[battingIndex];
        if (!batter) {
            console.warn(`Batter at index ${battingIndex} not found for team B`);
            return '';
        }
        return `
            <tr>
                <td>${batter.name || `Player ${displayIndex + 1}`}</td>
                <td><input type="number" id="teamB_runs_${battingIndex}" value="${batter.runs || 0}" min="0" oninput="updateBatterData('B', ${battingIndex}, 'runs', this.value)" ${disabledAttr}></td>
                <td><input type="number" id="teamB_balls_${battingIndex}" value="${batter.balls || 0}" min="0" oninput="updateBatterData('B', ${battingIndex}, 'balls', this.value)" ${disabledAttr}></td>
            </tr>
        `;
    }).join('');
    document.getElementById('teamBBatters').innerHTML = teamBBattersHTML;

    // Update labels and display totals area
    document.getElementById('teamATotalLabel').textContent = `${match.teamA} Total`;
    document.getElementById('teamBTotalLabel').textContent = `${match.teamB} Total`;
    
    // Update live totals
    updateLiveTotals(match);
}

function updateBatterData(team, index, field, value) {
    const match = appState.matches[appState.currentMatchNumber - 1];
    const batters = team === 'A' ? match.teamABatters : match.teamBBatters;
    batters[index][field] = parseInt(value) || 0;
    
    // Update totals in real-time
    updateLiveTotals(match);
}

function updateLiveTotals(match) {
    // Calculate current totals for runs
    const teamATotal = calculateTeamTotal(match.teamABatters);
    const teamBTotal = calculateTeamTotal(match.teamBBatters);
    
    // Calculate current totals for balls
    const teamATotalBalls = calculateTeamTotalBalls(match.teamABatters);
    const teamBTotalBalls = calculateTeamTotalBalls(match.teamBBatters);
    
    // Update display in real-time
    document.getElementById('teamATotal').textContent = teamATotal;
    document.getElementById('teamBTotal').textContent = teamBTotal;
    document.getElementById('teamABalls').textContent = teamATotalBalls;
    document.getElementById('teamBBalls').textContent = teamBTotalBalls;
}

async function saveMatch() {
    const match = appState.matches[appState.currentMatchNumber - 1];

    if (!match) {
        alert('Error: Match not found');
        console.error('Match not found:', appState.currentMatchNumber);
        return;
    }

    // Calculate totals
    match.teamATotal = calculateTeamTotal(match.teamABatters);
    match.teamBTotal = calculateTeamTotal(match.teamBBatters);

    console.log('Saving match:', match.matchNumber, 'Totals:', match.teamATotal, 'vs', match.teamBTotal);

    // Validate data
    if (match.teamATotal === 0 && match.teamBTotal === 0) {
        alert('Please enter scoring data before saving');
        return;
    }

    // Mark as saved
    match.saved = true;

    // Update team statistics
    updateTeamStats(match.teamA, match.teamB, match);
    updateOrangeCap(match);

    // Save to localStorage
    try {
        await saveData();
        
        // Update displays
        renderMatchEntry(match);
        updateMatchCounter();
        updateMatchSelector();
        updatePointsTable();
        updateOrangeCap();
        renderMatchSummary();

        alert(`Match ${match.matchNumber} saved successfully!\n${match.teamA}: ${match.teamATotal}\n${match.teamB}: ${match.teamBTotal}`);
    } catch (error) {
        match.saved = false; // revert local state changes
        updateTeamStats(); // recalculate without the failed match
        alert('Failed to save match to Firebase: ' + error.message);
    }
}


function calculateTeamTotal(batters) {
    return batters.reduce((sum, batter) => sum + (batter.runs || 0), 0);
}

function calculateTeamTotalBalls(batters) {
    return batters.reduce((sum, batter) => sum + (batter.balls || 0), 0);
}

function updateTeamStats(teamAName, teamBName, match) {
    // Reset ALL team stats and recalculate from scratch using all saved matches
    // This prevents double-counting when a match is re-saved
    appState.teams.forEach(team => {
        team.matchesPlayed = 0;
        team.wins = 0;
        team.losses = 0;
        team.ties = 0;
        team.points = 0;
        team.runsScored = 0;
        team.ballsFaced = 0;
        team.runsConceded = 0;
        team.ballsBowled = 0;
        team.recentForm = [];
    });

    const savedCount = appState.matches.filter(m => m.saved).length;

    appState.matches.forEach(m => {
        if (!m.saved) return;

        const tA = appState.teams.find(t => t.name === m.teamA);
        const tB = appState.teams.find(t => t.name === m.teamB);
        if (!tA || !tB) return;

        tA.matchesPlayed++;
        tB.matchesPlayed++;

        tA.runsScored += m.teamATotal;
        tA.ballsFaced += m.teamABatters.reduce((sum, b) => sum + (b.balls || 0), 0);
        tA.runsConceded += m.teamBTotal;
        tA.ballsBowled += m.teamBBatters.reduce((sum, b) => sum + (b.balls || 0), 0);

        tB.runsScored += m.teamBTotal;
        tB.ballsFaced += m.teamBBatters.reduce((sum, b) => sum + (b.balls || 0), 0);
        tB.runsConceded += m.teamATotal;
        tB.ballsBowled += m.teamABatters.reduce((sum, b) => sum + (b.balls || 0), 0);

        if (m.teamATotal > m.teamBTotal) {
            tA.points += 2; tA.wins++;
            tA.recentForm.push('W');
            tB.losses++;
            tB.recentForm.push('L');
        } else if (m.teamBTotal > m.teamATotal) {
            tB.points += 2; tB.wins++;
            tB.recentForm.push('W');
            tA.losses++;
            tA.recentForm.push('L');
        } else {
            tA.points += 1; tA.ties++;
            tB.points += 1; tB.ties++;
            tA.recentForm.push('T');
            tB.recentForm.push('T');
        }

        // Keep only last 5 results
        tA.recentForm = tA.recentForm.slice(-5);
        tB.recentForm = tB.recentForm.slice(-5);
    });

    // Recalculate NRR for all teams
    appState.teams.forEach(team => {
        team.nrr = calculateNRR(team);
    });
}

// =============================================
// POINTS TABLE
// =============================================

function calculateNRR(teamData) {
    if (teamData.matchesPlayed === 0) return 0;

    const oversFaced = teamData.ballsFaced / 6;
    const oversBowled = teamData.ballsBowled / 6;

    const runRate = oversFaced > 0 ? teamData.runsScored / oversFaced : 0;
    const wicketRate = oversBowled > 0 ? teamData.runsConceded / oversBowled : 0;

    return parseFloat((runRate - wicketRate).toFixed(3));
}

function updatePointsTable() {
    const sortedTeams = [...appState.teams].sort((a, b) => {
        if (b.points !== a.points) {
            return b.points - a.points;
        }
        return b.nrr - a.nrr;
    });

    renderPointsTable(sortedTeams);

    console.assert(sortedTeams.length === 10, 'Should have 10 teams');
    console.assert(sortedTeams[0].points >= sortedTeams[9].points, 'Teams should be sorted by points descending');
}

function renderPointsTable(teams) {
    const tbody = document.getElementById('pointsTableBody');

    if (teams.every(t => t.matchesPlayed === 0)) {
        tbody.innerHTML = '<tr><td colspan="8">No matches played yet</td></tr>';
        return;
    }

    tbody.innerHTML = teams.map(team => {
        const recentForm = team.recentForm || [];
        const recentFormHtml = recentForm.map(result => {
            if (result === 'W') return '✅';
            if (result === 'L') return '❌';
            if (result === 'T') return '🟰';
        }).join(' ');
        
        return `
        <tr>
            <td><strong>${team.name}</strong></td>
            <td>${team.matchesPlayed}</td>
            <td>${team.wins}</td>
            <td>${team.losses}</td>
            <td>${team.ties}</td>
            <td><strong>${team.points}</strong></td>
            <td>${team.nrr.toFixed(3)}</td>
            <td class="recent-form">${recentFormHtml}</td>
        </tr>
    `;
    }).join('');
}

function sortPointsTable(column) {
    // Toggle direction if same column is clicked
    if (pointsTableSort.column === column) {
        pointsTableSort.direction = pointsTableSort.direction === 'asc' ? 'desc' : 'asc';
    } else {
        pointsTableSort.column = column;
        pointsTableSort.direction = 'desc';
    }

    // Get current teams and sort
    let sortedTeams = [...appState.teams];

    switch(pointsTableSort.column) {
        case 'name':
            sortedTeams.sort((a, b) => a.name.localeCompare(b.name));
            break;
        case 'played':
            sortedTeams.sort((a, b) => a.matchesPlayed - b.matchesPlayed);
            break;
        case 'wins':
            sortedTeams.sort((a, b) => a.wins - b.wins);
            break;
        case 'losses':
            sortedTeams.sort((a, b) => a.losses - b.losses);
            break;
        case 'ties':
            sortedTeams.sort((a, b) => a.ties - b.ties);
            break;
        case 'points':
            sortedTeams.sort((a, b) => a.points - b.points);
            break;
        case 'nrr':
            sortedTeams.sort((a, b) => a.nrr - b.nrr);
            break;
        default:
            sortedTeams.sort((a, b) => b.points - a.points || b.nrr - a.nrr);
    }

    // Reverse for descending order
    if (pointsTableSort.direction === 'desc') {
        sortedTeams.reverse();
    }

    renderPointsTable(sortedTeams);
}

function sortTeamStats(column) {
    // Toggle direction if same column is clicked
    if (teamStatsSort.column === column) {
        teamStatsSort.direction = teamStatsSort.direction === 'asc' ? 'desc' : 'asc';
    } else {
        teamStatsSort.column = column;
        teamStatsSort.direction = 'desc';
    }

    renderTeamStatsTable();
}

// =============================================
// ORANGE CAP
// =============================================

function updateOrangeCap(matchToUpdate = null) {
    // Recalculate all player stats
    TEAMS.forEach(team => {
        if (!appState.players[team]) {
            appState.players[team] = {};
        }
        getPlayersForTeam(team).forEach(playerName => {
            if (!appState.players[team][playerName]) {
                appState.players[team][playerName] = {
                    name: playerName,
                    team,
                    runs: 0,
                    balls: 0,
                    innings: 0
                };
            } else {
                appState.players[team][playerName].runs = 0;
                appState.players[team][playerName].balls = 0;
                appState.players[team][playerName].innings = 0;
            }
        });
    });

    // Aggregate from all saved matches
    appState.matches.forEach(match => {
        if (match.saved) {
            match.teamABatters.forEach(batter => {
                if (appState.players[match.teamA] && appState.players[match.teamA][batter.name]) {
                    const player = appState.players[match.teamA][batter.name];
                    player.runs += batter.runs || 0;
                    player.balls += batter.balls || 0;
                    if ((batter.balls || 0) > 0 || (batter.runs || 0) > 0) {
                        player.innings += 1;
                    }
                }
            });

            match.teamBBatters.forEach(batter => {
                if (appState.players[match.teamB] && appState.players[match.teamB][batter.name]) {
                    const player = appState.players[match.teamB][batter.name];
                    player.runs += batter.runs || 0;
                    player.balls += batter.balls || 0;
                    if ((batter.balls || 0) > 0 || (batter.runs || 0) > 0) {
                        player.innings += 1;
                    }
                }
            });
        }
    });

    renderOrangeCap();
}

function sortOrangeCap(column) {
    // Toggle direction if same column is clicked
    if (orangeCapSort.column === column) {
        orangeCapSort.direction = orangeCapSort.direction === 'asc' ? 'desc' : 'asc';
    } else {
        orangeCapSort.column = column;
        orangeCapSort.direction = 'desc'; // Default to descending for new column
    }
    
    renderOrangeCap();
}

function renderOrangeCap() {
    const allPlayers = [];

    // Ensure all players are initialized
    TEAMS.forEach(team => {
        if (!appState.players[team]) {
            appState.players[team] = {};
        }
        getPlayersForTeam(team).forEach(playerName => {
            if (!appState.players[team][playerName]) {
                appState.players[team][playerName] = {
                    name: playerName,
                    team,
                    runs: 0,
                    balls: 0,
                    innings: 0
                };
            }
            allPlayers.push(appState.players[team][playerName]);
        });
    });

    // Sort based on current sort state
    allPlayers.sort((a, b) => {
        let valueA, valueB;
        
        switch(orangeCapSort.column) {
            case 'runs':
                valueA = a.runs;
                valueB = b.runs;
                break;
            case 'balls':
                valueA = a.balls;
                valueB = b.balls;
                break;
            case 'innings':
                valueA = a.innings;
                valueB = b.innings;
                break;
            case 'avg':
                valueA = a.innings > 0 ? a.runs / a.innings : 0;
                valueB = b.innings > 0 ? b.runs / b.innings : 0;
                break;
            case 'sr':
                valueA = a.balls > 0 ? (a.runs / a.balls) * 100 : 0;
                valueB = b.balls > 0 ? (b.runs / b.balls) * 100 : 0;
                break;
            default:
                valueA = a.runs;
                valueB = b.runs;
        }
        
        if (orangeCapSort.direction === 'asc') {
            return valueA - valueB;
        } else {
            return valueB - valueA;
        }
    });

    const tbody = document.getElementById('orangeCapBody');

    tbody.innerHTML = allPlayers.map((player, idx) => {
        const avg = player.innings > 0 ? (player.runs / player.innings).toFixed(2) : '0.00';
        const sr = player.balls > 0 ? ((player.runs / player.balls) * 100).toFixed(2) : '0.00';
        return `
            <tr>
                <td>${idx + 1}</td>
                <td><strong>${player.name}</strong></td>
                <td>${player.team}</td>
                <td><strong>${player.runs}</strong></td>
                <td>${player.balls}</td>
                <td>${player.innings}</td>
                <td>${avg}</td>
                <td>${sr}</td>
            </tr>
        `;
    }).join('');

    console.assert(allPlayers.length === 30, 'Should have all 30 players');
}

// =============================================
// STATS PAGE
// =============================================

function renderStatsPage() {
    updateTopTeamScores();
    updateTopBatterScores();
    updateTopChases();
    updateLowestDefenses();
    renderTeamStatsTable();
}

function updateTopTeamScores() {
    const tbody = document.getElementById('topTeamScoresBody');
    const scores = [];

    // Extract all team scores from saved matches
    appState.matches.forEach((match, idx) => {
        if (match.saved && match.teamA && match.teamB) {
            if (match.teamATotal > 0) {
                scores.push({
                    team: match.teamA,
                    opponent: match.teamB,
                    runs: match.teamATotal,
                    matchNum: match.matchNumber
                });
            }
            if (match.teamBTotal > 0) {
                scores.push({
                    team: match.teamB,
                    opponent: match.teamA,
                    runs: match.teamBTotal,
                    matchNum: match.matchNumber
                });
            }
        }
    });

    if (scores.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4">No matches played yet</td></tr>';
        return;
    }

    // Sort by runs descending and take top 5
    scores.sort((a, b) => b.runs - a.runs);
    const top5 = scores.slice(0, 5);

    tbody.innerHTML = top5.map((score, idx) => `
        <tr>
            <td>${idx + 1}</td>
            <td>${score.team}</td>
            <td>${score.opponent}</td>
            <td><strong>${score.runs}</strong></td>
            <td>Match #${score.matchNum}</td>
        </tr>
    `).join('');
}

function updateTopBatterScores() {
    const tbody = document.getElementById('topBatterScoresBody');
    const scores = [];

    // Extract all batter scores from saved matches
    appState.matches.forEach((match, idx) => {
        if (match.saved && match.teamA && match.teamB) {
            // Team A batters
            match.teamABatters.forEach(batter => {
                if (batter.runs > 0) {
                    scores.push({
                        player: batter.name,
                        team: match.teamA,
                        opponent: match.teamB,
                        runs: batter.runs,
                        matchNum: match.matchNumber
                    });
                }
            });
            // Team B batters
            match.teamBBatters.forEach(batter => {
                if (batter.runs > 0) {
                    scores.push({
                        player: batter.name,
                        team: match.teamB,
                        opponent: match.teamA,
                        runs: batter.runs,
                        matchNum: match.matchNumber
                    });
                }
            });
        }
    });

    if (scores.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5">No matches played yet</td></tr>';
        return;
    }

    // Sort by runs descending and take top 5
    scores.sort((a, b) => b.runs - a.runs);
    const top5 = scores.slice(0, 5);

    tbody.innerHTML = top5.map((score, idx) => `
        <tr>
            <td>${idx + 1}</td>
            <td>${score.player}</td>
            <td>${score.team}</td>
            <td>${score.opponent}</td>
            <td><strong>${score.runs}</strong></td>
            <td>Match #${score.matchNum}</td>
        </tr>
    `).join('');
}

function updateTopChases() {
    const tbody = document.getElementById('topChasesBody');
    const chases = [];

    // Extract successful chases from saved matches
    appState.matches.forEach((match, idx) => {
        if (match.saved && match.teamA && match.teamB) {
            // If Team B scored more than Team A, Team B was chasing
            if (match.teamBTotal > match.teamATotal) {
                chases.push({
                    chasingTeam: match.teamB,
                    target: match.teamATotal,
                    achieved: match.teamBTotal,
                    margin: match.teamBTotal - match.teamATotal,
                    matchNum: match.matchNumber
                });
            }
        }
    });

    if (chases.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5">No successful chases yet</td></tr>';
        return;
    }

    // Sort by achieved score descending (highest chases first)
    chases.sort((a, b) => b.achieved - a.achieved);
    const top5 = chases.slice(0, 5);

    tbody.innerHTML = top5.map((chase, idx) => `
        <tr>
            <td>${idx + 1}</td>
            <td>${chase.chasingTeam}</td>
            <td>${chase.target}</td>
            <td><strong>${chase.achieved}</strong></td>
            <td>Match #${chase.matchNum}</td>
        </tr>
    `).join('');
}

function updateLowestDefenses() {
    const tbody = document.getElementById('lowestDefensesBody');
    const defenses = [];

    // Extract successful defenses from saved matches
    appState.matches.forEach((match, idx) => {
        if (match.saved && match.teamA && match.teamB) {
            // If Team A scored more than Team B, Team A defended (scored first, won)
            if (match.teamATotal > match.teamBTotal) {
                defenses.push({
                    defendingTeam: match.teamA,
                    score: match.teamATotal,
                    opposition: match.teamB,
                    oppositionScore: match.teamBTotal,
                    margin: match.teamATotal - match.teamBTotal,
                    matchNum: match.matchNumber
                });
            }
        }
    });

    if (defenses.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5">No successful defenses yet</td></tr>';
        return;
    }

    // Sort by score ascending (lowest defended score first)
    defenses.sort((a, b) => a.score - b.score);
    const top5 = defenses.slice(0, 5);

    tbody.innerHTML = top5.map((defense, idx) => `
        <tr>
            <td>${idx + 1}</td>
            <td>${defense.defendingTeam}</td>
            <td><strong>${defense.score}</strong></td>
            <td>${defense.opposition}</td>
            <td>Match #${defense.matchNum}</td>
        </tr>
    `).join('');
}

function renderTeamStatsTable() {
    const tbody = document.getElementById('teamStatsBody');
    
    // Calculate stats for each team
    const teamStats = {};
    
    TEAMS.forEach(team => {
        teamStats[team] = {
            name: team,
            matchesPlayed: 0,
            runsScored: 0,
            ballsFaced: 0,
            runsConceded: 0,
            ballsBowled: 0
        };
    });

    // Aggregate stats from all saved matches
    appState.matches.forEach(match => {
        if (match.saved && match.teamA && match.teamB) {
            // Team A stats
            teamStats[match.teamA].matchesPlayed++;
            teamStats[match.teamA].runsScored += match.teamATotal;
            teamStats[match.teamA].ballsFaced += match.teamABatters.reduce((sum, b) => sum + b.balls, 0);
            teamStats[match.teamA].runsConceded += match.teamBTotal;
            
            // Team B stats
            teamStats[match.teamB].matchesPlayed++;
            teamStats[match.teamB].runsScored += match.teamBTotal;
            teamStats[match.teamB].ballsFaced += match.teamBBatters.reduce((sum, b) => sum + b.balls, 0);
            teamStats[match.teamB].runsConceded += match.teamATotal;
            
            // Calculate balls bowled (it's the balls faced by the opposition)
            teamStats[match.teamA].ballsBowled += match.teamBBatters.reduce((sum, b) => sum + b.balls, 0);
            teamStats[match.teamB].ballsBowled += match.teamABatters.reduce((sum, b) => sum + b.balls, 0);
        }
    });

    // Filter teams that have played at least one match
    let playedTeams = Object.values(teamStats).filter(t => t.matchesPlayed > 0);

    if (playedTeams.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9">No matches played yet</td></tr>';
        return;
    }

    // Sort based on current sort state
    playedTeams.sort((a, b) => {
        let valueA, valueB;
        
        switch(teamStatsSort.column) {
            case 'name':
                valueA = a.name;
                valueB = b.name;
                return teamStatsSort.direction === 'asc' ? 
                    valueA.localeCompare(valueB) : 
                    valueB.localeCompare(valueA);
            case 'played':
                valueA = a.matchesPlayed;
                valueB = b.matchesPlayed;
                break;
            case 'runsScored':
                valueA = a.runsScored;
                valueB = b.runsScored;
                break;
            case 'ballsFaced':
                valueA = a.ballsFaced;
                valueB = b.ballsFaced;
                break;
            case 'battingRR':
                valueA = a.ballsFaced > 0 ? (a.runsScored / (a.ballsFaced / 6)) : 0;
                valueB = b.ballsFaced > 0 ? (b.runsScored / (b.ballsFaced / 6)) : 0;
                break;
            case 'runsConceded':
                valueA = a.runsConceded;
                valueB = b.runsConceded;
                break;
            case 'ballsBowled':
                valueA = a.ballsBowled;
                valueB = b.ballsBowled;
                break;
            case 'bowlingRR':
                valueA = a.ballsBowled > 0 ? (a.runsConceded / (a.ballsBowled / 6)) : 0;
                valueB = b.ballsBowled > 0 ? (b.runsConceded / (b.ballsBowled / 6)) : 0;
                break;
            case 'nrr':
                const battingRRA = a.ballsFaced > 0 ? (a.runsScored / (a.ballsFaced / 6)) : 0;
                const bowlingRRA = a.ballsBowled > 0 ? (a.runsConceded / (a.ballsBowled / 6)) : 0;
                const battingRRB = b.ballsFaced > 0 ? (b.runsScored / (b.ballsFaced / 6)) : 0;
                const bowlingRRB = b.ballsBowled > 0 ? (b.runsConceded / (b.ballsBowled / 6)) : 0;
                valueA = battingRRA - bowlingRRA;
                valueB = battingRRB - bowlingRRB;
                break;
            default:
                valueA = b.matchesPlayed - a.matchesPlayed;
        }
        
        if (teamStatsSort.direction === 'asc') {
            return valueA - valueB;
        } else {
            return valueB - valueA;
        }
    });

    tbody.innerHTML = playedTeams.map((stats, idx) => {
        const battingRR = stats.ballsFaced > 0 ? (stats.runsScored / (stats.ballsFaced / 6)).toFixed(2) : '0.00';
        const bowlingRR = stats.ballsBowled > 0 ? (stats.runsConceded / (stats.ballsBowled / 6)).toFixed(2) : '0.00';
        const nrr = (parseFloat(battingRR) - parseFloat(bowlingRR)).toFixed(2);

        return `
            <tr>
                <td>${stats.name}</td>
                <td>${stats.matchesPlayed}</td>
                <td>${stats.runsScored}</td>
                <td>${stats.ballsFaced}</td>
                <td>${battingRR}</td>
                <td>${stats.runsConceded}</td>
                <td>${stats.ballsBowled}</td>
                <td>${bowlingRR}</td>
                <td>${nrr}</td>
            </tr>
        `;
    }).join('');
}

// =============================================
// PLAYOFFS
// =============================================

function checkPlayoffsUnlock() {
    const savedMatches = appState.matches.filter(m => m.saved).length;
    return savedMatches === 90;
}

function getPlayoffTeams() {
    const sortedTeams = [...appState.teams].sort((a, b) => {
        if (b.points !== a.points) {
            return b.points - a.points;
        }
        return b.nrr - a.nrr;
    });

    return sortedTeams.slice(0, 4);
}

function renderPlayoffs() {
    const isUnlocked = checkPlayoffsUnlock();
    const lockedMsg = document.getElementById('playoffsLockedMessage');
    const unlockedContent = document.getElementById('playoffsUnlocked');

    const matchCount = appState.matches.filter(m => m.saved).length;
    document.getElementById('playoffsMatchCount').textContent = matchCount;

    if (!isUnlocked) {
        lockedMsg.style.display = 'block';
        unlockedContent.style.display = 'none';
    } else {
        lockedMsg.style.display = 'none';
        unlockedContent.style.display = 'block';

        const topTeams = getPlayoffTeams();
        console.assert(topTeams.length === 4, 'Should have exactly 4 playoff teams');

        // Qualifier 1: 1st vs 2nd
        document.getElementById('q1Team1').textContent = topTeams[0].name;
        document.getElementById('q1Team2').textContent = topTeams[1].name;

        // Qualifier 2: Winner Q1 vs Winner Eliminator (to be determined)
        document.getElementById('q2Team1').textContent = `Winner Q1`;
        document.getElementById('q2Team2').textContent = `Winner Eliminator`;

        // Eliminator: 3rd vs 4th
        document.getElementById('elimTeam1').textContent = topTeams[2].name;
        document.getElementById('elimTeam2').textContent = topTeams[3].name;

        // Final: Winner Q1 vs Winner Q2/Eliminator
        document.getElementById('finalTeam1').textContent = `Winner Q1`;
        document.getElementById('finalTeam2').textContent = `Winner Q2/Eliminator`;

        // Generate and display playoff match entry buttons
        generatePlayoffMatches();
        displayPlayoffMatchEntryLinks();
    }
}

// Generate playoff match fixtures based on top 4 teams
function generatePlayoffMatches() {
    const topTeams = getPlayoffTeams();
    if (topTeams.length !== 4) return;

    appState.playoffMatches = [
        {
            matchNumber: 91,
            matchType: 'Qualifier 1',
            teamA: topTeams[0].name,
            teamB: topTeams[1].name,
            teamABatters: getPlayersForTeam(topTeams[0].name).map(name => ({ name, runs: 0, balls: 0 })),
            teamBBatters: getPlayersForTeam(topTeams[1].name).map(name => ({ name, runs: 0, balls: 0 })),
            teamATotal: 0,
            teamBTotal: 0,
            saved: false
        },
        {
            matchNumber: 92,
            matchType: 'Eliminator',
            teamA: topTeams[2].name,
            teamB: topTeams[3].name,
            teamABatters: getPlayersForTeam(topTeams[2].name).map(name => ({ name, runs: 0, balls: 0 })),
            teamBBatters: getPlayersForTeam(topTeams[3].name).map(name => ({ name, runs: 0, balls: 0 })),
            teamATotal: 0,
            teamBTotal: 0,
            saved: false
        },
        {
            matchNumber: 93,
            matchType: 'Qualifier 2',
            teamA: null,
            teamB: null,
            teamABatters: [],
            teamBBatters: [],
            teamATotal: 0,
            teamBTotal: 0,
            saved: false
        },
        {
            matchNumber: 94,
            matchType: 'Final',
            teamA: null,
            teamB: null,
            teamABatters: [],
            teamBBatters: [],
            teamATotal: 0,
            teamBTotal: 0,
            saved: false
        }
    ];
}

// Display playoff match entry links in the bracket
function displayPlayoffMatchEntryLinks() {
    const linksContainer = document.getElementById('playoffEntryLinks');
    let html = '<div class="playoff-entry-section"><h4>Enter Match Results</h4><div class="playoff-entry-buttons">';
    
    appState.playoffMatches.forEach((match, idx) => {
        if (match.saved) {
            html += `<button class="btn btn-playoff-entry" onclick="loadPlayoffMatch(${idx})" style="background: #10b981;">` + match.matchType + ` ✓</button>`;
        } else if (match.teamA && match.teamB) {
            html += `<button class="btn btn-playoff-entry" onclick="loadPlayoffMatch(${idx})">` + match.matchType + `</button>`;
        } else {
            html += `<button class="btn btn-playoff-entry" disabled>` + match.matchType + ` (Pending)</button>`;
        }
    });
    
    html += '</div></div>';
    linksContainer.innerHTML = html;
}

// Load playoff match for entry
function loadPlayoffMatch(index) {
    if (index < 0 || index >= appState.playoffMatches.length) return;
    
    const match = appState.playoffMatches[index];
    
    // If teams not determined yet, show message
    if (!match.teamA || !match.teamB) {
        alert(match.matchType + ' teams will be determined after previous match results.');
        return;
    }
    
    appState.currentPlayoffMatchIndex = index;
    
    // Populate match selector
    const selector = document.getElementById('playoffMatchSelector');
    selector.innerHTML = '';
    appState.playoffMatches.forEach((m, i) => {
        if (m.teamA && m.teamB) {
            const option = document.createElement('option');
            option.value = i;
            option.textContent = m.matchType + ': ' + m.teamA + ' vs ' + m.teamB;
            selector.appendChild(option);
        }
    });
    selector.value = index;
    
    displayPlayoffMatch(match);
    showSection('playoff-match-entry');
}

// Display playoff match details
function displayPlayoffMatch(match) {
    const displayArea = document.getElementById('playoffMatchDisplayArea');
    
    if (!match.teamA || !match.teamB) {
        displayArea.style.display = 'none';
        return;
    }
    
    displayArea.style.display = 'block';
    
    document.getElementById('playoffTeamAName').textContent = match.teamA;
    document.getElementById('playoffTeamBName').textContent = match.teamB;
    document.getElementById('playoffTeamATitle').textContent = match.teamA + ' Batters';
    document.getElementById('playoffTeamBTitle').textContent = match.teamB + ' Batters';
    
    // Populate batter input tables
    const disabledAttr = !isAdmin ? ' disabled' : '';
    
    const teamABattersHtml = match.teamABatters.map(batter => {
        return '<tr><td>' + batter.name + '</td><td><input type="number" min="0" value="' + batter.runs + '" onchange="updatePlayoffBatterRuns(0, \'' + batter.name + '\', this.value)"' + disabledAttr + '></td><td><input type="number" min="0" value="' + batter.balls + '" onchange="updatePlayoffBatterBalls(0, \'' + batter.name + '\', this.value)"' + disabledAttr + '></td></tr>';
    }).join('');
    
    const teamBBattersHtml = match.teamBBatters.map(batter => {
        return '<tr><td>' + batter.name + '</td><td><input type="number" min="0" value="' + batter.runs + '" onchange="updatePlayoffBatterRuns(1, \'' + batter.name + '\', this.value)"' + disabledAttr + '></td><td><input type="number" min="0" value="' + batter.balls + '" onchange="updatePlayoffBatterBalls(1, \'' + batter.name + '\', this.value)"' + disabledAttr + '></td></tr>';
    }).join('');
    
    document.getElementById('playoffTeamABatters').innerHTML = teamABattersHtml;
    document.getElementById('playoffTeamBBatters').innerHTML = teamBBattersHtml;
    
    updatePlayoffMatchTotals();
}

// Update playoff batter runs
function updatePlayoffBatterRuns(teamIndex, batterName, value) {
    const match = appState.playoffMatches[appState.currentPlayoffMatchIndex];
    const batters = teamIndex === 0 ? match.teamABatters : match.teamBBatters;
    const batter = batters.find(b => b.name === batterName);
    if (batter) {
        batter.runs = parseInt(value) || 0;
    }
    updatePlayoffMatchTotals();
}

// Update playoff batter balls
function updatePlayoffBatterBalls(teamIndex, batterName, value) {
    const match = appState.playoffMatches[appState.currentPlayoffMatchIndex];
    const batters = teamIndex === 0 ? match.teamABatters : match.teamBBatters;
    const batter = batters.find(b => b.name === batterName);
    if (batter) {
        batter.balls = parseInt(value) || 0;
    }
    updatePlayoffMatchTotals();
}

// Update playoff match totals display
function updatePlayoffMatchTotals() {
    const match = appState.playoffMatches[appState.currentPlayoffMatchIndex];
    
    match.teamATotal = match.teamABatters.reduce((sum, b) => sum + b.runs, 0);
    match.teamBTotal = match.teamBBatters.reduce((sum, b) => sum + b.runs, 0);
    
    const teamABalls = match.teamABatters.reduce((sum, b) => sum + b.balls, 0);
    const teamBBalls = match.teamBBatters.reduce((sum, b) => sum + b.balls, 0);
    
    document.getElementById('playoffTeamATotal').textContent = match.teamATotal;
    document.getElementById('playoffTeamBTotal').textContent = match.teamBTotal;
    document.getElementById('playoffTeamABalls').textContent = teamABalls;
    document.getElementById('playoffTeamBBalls').textContent = teamBBalls;
}

// Save playoff match
async function savePlayoffMatch() {
    const match = appState.playoffMatches[appState.currentPlayoffMatchIndex];
    
    if (match.teamATotal === 0 && match.teamBTotal === 0) {
        alert('Please enter runs for at least one team.');
        return;
    }
    
    match.saved = true;
    
    // Update subsequent playoff matches based on results
    if (match.matchNumber === 91) {  // Qualifier 1 winner
        const q2Match = appState.playoffMatches[2];
        const elimMatch = appState.playoffMatches[1];
        const elimWinner = elimMatch.saved ? 
            (elimMatch.teamATotal > elimMatch.teamBTotal ? 
                elimMatch.teamA : elimMatch.teamB) : null;
        
        if (match.teamATotal > match.teamBTotal) {
            q2Match.teamA = match.teamA;
        } else {
            q2Match.teamA = match.teamB;
        }
        
        if (elimWinner && q2Match.teamA) {
            q2Match.teamB = elimWinner;
            q2Match.teamABatters = getPlayersForTeam(q2Match.teamA).map(name => ({ name, runs: 0, balls: 0 }));
            q2Match.teamBBatters = getPlayersForTeam(q2Match.teamB).map(name => ({ name, runs: 0, balls: 0 }));
        }
    } else if (match.matchNumber === 93) {  // Qualifier 2 winner
        const finalMatch = appState.playoffMatches[3];
        const q1Match = appState.playoffMatches[0];
        const q1Winner = q1Match.saved ?
            (q1Match.teamATotal > q1Match.teamBTotal ?
                q1Match.teamA : q1Match.teamB) : null;
        
        if (match.teamATotal > match.teamBTotal) {
            finalMatch.teamB = match.teamA;
        } else {
            finalMatch.teamB = match.teamB;
        }
        
        if (q1Winner && finalMatch.teamB) {
            finalMatch.teamA = q1Winner;
            finalMatch.teamABatters = getPlayersForTeam(finalMatch.teamA).map(name => ({ name, runs: 0, balls: 0 }));
            finalMatch.teamBBatters = getPlayersForTeam(finalMatch.teamB).map(name => ({ name, runs: 0, balls: 0 }));
        }
    }
    
    try {
        await saveData();
        displayPlayoffMatchEntryLinks();
        alert('Playoff match saved successfully!');
        showSection('playoffs');
    } catch (e) {
        match.saved = false;
        alert('Failed to save playoff match to Firebase: ' + e.message);
    }
}

// =============================================
// UI NAVIGATION
// =============================================

function showSection(sectionId) {
    // Hide all sections
    document.querySelectorAll('.section').forEach(section => {
        section.classList.remove('active');
    });

    // Show selected section
    const section = document.getElementById(sectionId);
    if (section) {
        section.classList.add('active');
    }

    // Update selected navigation button
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    // Highlight current section button (if applicable)
    const navMap = {
        'dashboard': 0,
        'match-entry': 1,
        'points-table': 2,
        'orange-cap': 3,
        'stats': 4,
        'playoffs': 5
    };

    if (navMap[sectionId] !== undefined) {
        const navBtns = document.querySelectorAll('.nav-btn');
        if (navBtns[navMap[sectionId]]) {
            navBtns[navMap[sectionId]].classList.add('active');
        }
    }

    // Render section-specific content
    if (sectionId === 'points-table') {
        updatePointsTable();
    } else if (sectionId === 'orange-cap') {
        renderOrangeCap();
    } else if (sectionId === 'stats') {
        renderStatsPage();
    } else if (sectionId === 'playoffs') {
        renderPlayoffs();
    }
}

function renderDashboard() {
    updateMatchCounter();
    updateMatchSelector();
    renderMatchSummary();
}

function updateMatchCounter() {
    const savedMatches = appState.matches.filter(m => m.saved).length;
    document.getElementById('matchesPlayed').textContent = savedMatches;
}

function updateMatchSelector() {
    const selector = document.getElementById('matchSelector');
    selector.innerHTML = '<option value="">-- Select a match --</option>';

    appState.matches.forEach(match => {
        const status = match.saved ? ' ✓' : '';
        const option = document.createElement('option');
        option.value = match.matchNumber;
        option.textContent = `Match ${match.matchNumber}: ${match.teamA} vs ${match.teamB}${status}`;
        selector.appendChild(option);
    });
}

function renderMatchSummary(page = appState.summaryPage) {
    const tbody = document.getElementById('matchSummaryBody');
    const allMatches = appState.matches || [];

    if (allMatches.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center;">No matches available</td></tr>';
        renderMatchPagination(0, page);
        return;
    }

    const totalMatches = allMatches.length;
    const totalPages = Math.ceil(totalMatches / MATCH_SUMMARY_PAGE_SIZE) || 1;
    if (page < 1) page = 1;
    if (page > totalPages) page = totalPages;
    appState.summaryPage = page;

    const startIdx = (page - 1) * MATCH_SUMMARY_PAGE_SIZE;
    const pageMatches = allMatches.slice(startIdx, startIdx + MATCH_SUMMARY_PAGE_SIZE);

    tbody.innerHTML = pageMatches.map(match => {
        const played = match.saved;
        let result = '';
        let resultClass = '';

        if (played) {
            if (match.teamATotal > match.teamBTotal) {
                result = `${match.teamA} Won`;
                resultClass = 'result-win';
            } else if (match.teamBTotal > match.teamATotal) {
                result = `${match.teamB} Won`;
                resultClass = 'result-win';
            } else {
                result = 'Tie';
                resultClass = 'result-tie';
            }
        } else {
            result = 'Scheduled';
            resultClass = 'result-scheduled';
        }

        const teamATotal = played ? `<strong>${match.teamATotal}</strong>` : '-';
        const teamBTotal = played ? `<strong>${match.teamBTotal}</strong>` : '-';

        return `
            <tr>
                <td class="match-num"><a href="#" onclick="openMatch(${match.matchNumber}); return false;">M${match.matchNumber}</a></td>
                <td>${match.teamA}</td>
                <td>${teamATotal}</td>
                <td>${match.teamB}</td>
                <td>${teamBTotal}</td>
                <td class="${resultClass}">${result}</td>
            </tr>
        `;
    }).join('');

    renderMatchPagination(totalMatches, page);
}

function renderMatchPagination(totalMatches, currentPage = appState.summaryPage) {
    const container = document.getElementById('matchSummaryPagination');
    if (!container) return;

    const totalPages = Math.max(1, Math.ceil(totalMatches / MATCH_SUMMARY_PAGE_SIZE));
    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    let html = '';
    html += `<button class="page-btn" ${currentPage === 1 ? 'disabled' : ''} onclick="changeSummaryPage(${currentPage - 1})">Prev</button>`;

    const maxButtons = 7;
    let start = Math.max(1, currentPage - Math.floor(maxButtons / 2));
    let end = Math.min(totalPages, start + maxButtons - 1);
    if (end - start + 1 < maxButtons) {
        start = Math.max(1, end - maxButtons + 1);
    }

    for (let p = start; p <= end; p++) {
        if (p === currentPage) {
            html += `<button class="page-btn page-active" disabled>${p}</button>`;
        } else {
            html += `<button class="page-btn" onclick="changeSummaryPage(${p})">${p}</button>`;
        }
    }

    html += `<button class="page-btn" ${currentPage === totalPages ? 'disabled' : ''} onclick="changeSummaryPage(${currentPage + 1})">Next</button>`;

    container.innerHTML = html;
}

function changeSummaryPage(page) {
    renderMatchSummary(page);
}

// Helper to open a match entry and switch to match-entry section
function openMatch(matchNumber) {
    if (!matchNumber) return;
    showSection('match-entry');
    // small timeout to ensure section is visible before rendering
    setTimeout(() => loadMatch(matchNumber), 10);
}

// =============================================
// LOCALSTORAGE - DATA PERSISTENCE
// =============================================

function saveData() {
    if (!isAdmin) {
        console.log('Not an admin. Skipping data save.');
        return Promise.reject(new Error("Not an admin"));
    }
    
    // Strip any possible undefined values that would crash Firestore
    let cleanMatches = [], cleanTeams = [], cleanPlayers = {}, cleanPlayoffs = [];
    try {
        cleanMatches = JSON.parse(JSON.stringify(appState.matches));
        cleanTeams = JSON.parse(JSON.stringify(appState.teams));
        cleanPlayers = JSON.parse(JSON.stringify(appState.players));
        cleanPlayoffs = JSON.parse(JSON.stringify(appState.playoffMatches));
    } catch(e) {
        console.error('Error stringifying data', e);
        return Promise.reject(e);
    }

    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error("Firebase save timed out. Please verify you have clicked 'Create Database' in your Firebase Firestore console."));
        }, 5000);

        db.collection('ipl_data').doc('state').set({
            matches: cleanMatches,
            teams: cleanTeams,
            players: cleanPlayers,
            playoffMatches: cleanPlayoffs,
            lastSaved: firebase.firestore.FieldValue.serverTimestamp()
        })
        .then(() => {
            clearTimeout(timeout);
            console.log('✓ Data saved to Firestore');
            resolve();
        })
        .catch((error) => {
            clearTimeout(timeout);
            console.error('Error saving to Firestore:', error);
            reject(error);
        });
    });
}

function setupFirestoreListener() {
    db.collection('ipl_data').doc('state').onSnapshot((doc) => {
        if (doc.exists) {
            const data = doc.data();
            appState.matches = data.matches || [];
            appState.teams = data.teams || [];
            appState.players = data.players || {};
            appState.playoffMatches = data.playoffMatches || [];
            
            console.log('✓ Data synced from Firestore');

            // If Firestore doc exists but has empty arrays (e.g. newly created blank doc)
            if (appState.matches.length === 0 || appState.teams.length === 0) {
                console.log('Firestore data is essentially empty. Re-initializing default structures.');
                initializeData();
            }
            
            if (appState.teams.length > 0 && appState.matches.length > 0) {
                updateTeamStats();
            }
            
            renderDashboard();
            updateMatchSelector();
            updatePointsTable();
            updateOrangeCap();
            
            if (document.querySelectorAll('.section.active').length === 0) {
                showSection('dashboard');
            }
        } else {
            console.log('No data found in Firestore.');
            if (isAdmin) {
                saveData().catch(e => console.error(e));
            }
            // Even if not admin, local appState has been initialized so UI works.
            renderDashboard();
            updateMatchSelector();
            updatePointsTable();
            updateOrangeCap();
        }
    }, (error) => {
        console.error("Error listening to Firestore:", error);
        alert("Firestore sync failed: " + error.message + "\n\nIf you just created the database, please make sure you go to the 'Rules' tab in Firestore and allow reads/writes (e.g. Test Mode)!\n\nLoading app in offline mode.");
        
        // Fallback: render UI using local initialized data so it doesn't stay blank
        renderDashboard();
        updateMatchSelector();
        updatePointsTable();
        updateOrangeCap();
    });
}

function resetLeagueConfirm() {
    if (confirm('Are you sure you want to reset the entire league? This action cannot be undone.')) {
        resetLeague();
    }
}

async function resetLeague() {
    if (!isAdmin) return;

    appState = {
        matches: [],
        teams: [],
        players: {},
        playoffMatches: [],
        currentMatchNumber: null,
        currentPlayoffMatchNumber: null
    };

    initializeData();
    
    try {
        await saveData();
        renderDashboard();
        showSection('dashboard');
        alert('League has been reset. All data has been cleared.');
    } catch (e) {
        alert('Failed to reset league in Firebase: ' + e.message);
    }
}

async function simulateMatches() {
    if (!isAdmin) return;
    if (!confirm('Are you sure you want to randomly simulate all remaining matches?')) return;

    appState.matches.forEach(match => {
        if (!match.saved) {
            match.teamABatters.forEach(b => {
                b.runs = Math.floor(Math.random() * 60);
                b.balls = Math.floor(b.runs * (Math.random() * 0.5 + 0.5)); // slight variation in strike rate
            });
            match.teamBBatters.forEach(b => {
                b.runs = Math.floor(Math.random() * 60);
                b.balls = Math.floor(b.runs * (Math.random() * 0.5 + 0.5));
            });
            match.teamATotal = calculateTeamTotal(match.teamABatters);
            match.teamBTotal = calculateTeamTotal(match.teamBBatters);
            match.saved = true;
        }
    });

    updateTeamStats();
    updateOrangeCap();
    
    try {
        await saveData();
        renderDashboard();
        updateMatchSelector();
        alert('Simulated data for all matches!');
    } catch (e) {
        alert('Failed to save simulated matches: ' + e.message);
    }
}

// =============================================
// DARK MODE
// =============================================

/**
 * Initialize dark mode from localStorage and apply preference
 */
function initDarkMode() {
    const darkModeEnabled = localStorage.getItem('ipl_darkMode') === 'true';
    if (darkModeEnabled) {
        document.body.classList.add('dark-mode');
        updateDarkModeButton(true);
    } else {
        document.body.classList.remove('dark-mode');
        updateDarkModeButton(false);
    }
}

/**
 * Toggle dark mode and save preference
 */
function toggleDarkMode() {
    const isDarkMode = document.body.classList.toggle('dark-mode');
    localStorage.setItem('ipl_darkMode', isDarkMode);
    updateDarkModeButton(isDarkMode);
}

/**
 * Update dark mode button icon
 */
function updateDarkModeButton(isDarkMode) {
    const btn = document.getElementById('darkModeToggle');
    if (btn) {
        btn.textContent = isDarkMode ? '☀️' : '🌙';
        btn.title = isDarkMode ? 'Toggle light mode' : 'Toggle dark mode';
    }
}

// =============================================
// APP INITIALIZATION ON PAGE LOAD
// =============================================

document.addEventListener('DOMContentLoaded', function() {
    initDarkMode();
    initApp();
});
