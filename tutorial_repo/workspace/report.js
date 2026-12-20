// Prints the total sales. Run with: node report.js
// Known problem: the answer is NaN when a price is missing.
const fs = require("fs");

const lines = fs.readFileSync("sales.csv", "utf8").trim().split("\n").slice(1);

let total = 0;
for (const line of lines) {
  const [date, product, price, quantity] = line.split(",");
  total += parseInt(price) * parseInt(quantity);
}
console.log("Total sales:", total);
