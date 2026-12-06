import fs from 'fs';

//read transaction
const data = fs.readFileSync('bank-server/transactions.json', 'utf8');
const transactions = JSON.parse(data);

//heade
let text = 'txn_id,date,description,amount,type\n';

for(const txn of transactions){
    text = text + txn.txn_id + ',' + txn.date + ',' + txn.description + ',' + txn.amount + ',' + txn.type + '\n';
}

//report folder
if (!fs.existsSync('bank-server/reports')) {
  fs.mkdirSync('bank-server/reports');
}

const today = new Date().toISOString().slice(0, 10);

const filePath = 'bank-server/reports/statement_' + today + '.csv';
fs.writeFileSync(filePath, text);

console.log('Report created:', filePath);