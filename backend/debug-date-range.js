const moment = require('moment');

// Test the exact date logic from the backend
const today = new Date();
const targetYear = today.getFullYear(); // 2026
const targetMonth = today.getMonth() + 1; // March = 3

console.log('Today:', today.toISOString());
console.log('Target Year:', targetYear);
console.log('Target Month:', targetMonth);

// Test moment date construction (backend logic)
const start = moment([targetYear, targetMonth - 1, 1]).startOf('month').toDate();
const end = moment([targetYear, targetMonth - 1, 1]).endOf('month').toDate();

console.log('Backend Start Date:', start.toISOString());
console.log('Backend End Date:', end.toISOString());

// Test alternative date construction
const altStart = moment().year(targetYear).month(targetMonth - 1).startOf('month').toDate();
const altEnd = moment().year(targetYear).month(targetMonth - 1).endOf('month').toDate();

console.log('Alternative Start:', altStart.toISOString());
console.log('Alternative End:', altEnd.toISOString());

// Test manual date construction
const manualStart = new Date(targetYear, targetMonth - 1, 1);
const manualEnd = new Date(targetYear, targetMonth, 0); // Last day of previous month

console.log('Manual Start:', manualStart.toISOString());
console.log('Manual End:', manualEnd.toISOString());

// Check what moment([year, month, day]) actually creates
const momentTest = moment([2026, 2, 1]); // March 2026 (month is 0-indexed in moment array)
console.log('Moment [2026, 2, 1]:', momentTest.toISOString());

// Test with current month (March = 2 in moment array)
const currentMonth = moment([2026, 2, 1]);
console.log('Current month start:', currentMonth.startOf('month').toISOString());
console.log('Current month end:', currentMonth.endOf('month').toISOString());
