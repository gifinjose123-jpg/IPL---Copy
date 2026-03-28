const fs = require('fs');
let code = fs.readFileSync('app.js', 'utf8');

// We just extract the functions and mock DOM/Firebase completely safely 
code = code.replace(/document\./g, 'console.')
           .replace(/window\./g, 'global.')
           .replace(/alert\(/g, 'console.log(')
           .replace(/try\s*\{\s*firebase\.initializeApp[\s\S]*?const db = firebase\.firestore\(\);/m, `
const db = { 
  collection: () => ({ 
    doc: () => ({ 
      set: (obj) => { 
        return new Promise((resolve) => {
            checkForUndefined(obj);
            resolve();
        });
      },
      onSnapshot: () => {} 
    }) 
  }) 
};
const firebase = { firestore: { FieldValue: { serverTimestamp: () => 'TIMESTAMP' } }, auth: () => ({ onAuthStateChanged: () => {} }) };
           `)
           .replace(/auth\.onAuthStateChanged\([\s\S]*?\);/m, '')
           .replace(/let isAdmin = false;/g, 'let isAdmin = true;');

let script = `
function checkForUndefined(obj, path = '') {
    if (obj === undefined) {
        console.error('UNDEFINED FOUND AT PATH: ' + path);
        process.exit(1);
    }
    if (obj === null || typeof obj !== 'object') return;
    
    if (Array.isArray(obj)) {
        for (let i = 0; i < obj.length; i++) {
            checkForUndefined(obj[i], path + '[' + i + ']');
        }
    } else {
        for (let key in obj) {
            checkForUndefined(obj[key], path + '.' + key);
        }
    }
}
` + code + `
try {
    initializeData();

    const match = appState.matches[0];
    appState.currentMatchNumber = 1;
    if(match.battingOrderA.length === 0) generateBattingOrder(match);

    updateBatterData('A', 0, 'runs', '15');
    updateBatterData('B', 1, 'runs', '20');

    saveMatch();

    console.log('Test complete! No undefined found.');
} catch(e) {
    if(e.message && e.message.includes('console.getElementById is not a function')) {
        // ignore dom errors
        console.log('DOM error ignored. Checking saveData...');
        saveData();
    } else {
        console.error(e);
    }
}
`;

fs.writeFileSync('test_runner.js', script);
