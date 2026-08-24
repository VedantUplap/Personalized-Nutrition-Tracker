// Returns today's date as YYYY-MM-DD using LOCAL time (server timezone),
// not UTC. Using `new Date().toISOString()` shifts the date near midnight
// in timezones ahead of UTC (e.g. IST, UTC+5:30) and must be avoided.
function todayLocal() {
    return toLocalDateString(new Date());
}

function toLocalDateString(d) {
    const year  = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day   = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

module.exports = { todayLocal, toLocalDateString };
