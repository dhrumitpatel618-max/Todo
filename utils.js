window.Utils = {
    // Get array of days for grid in a month
    getDaysForMonth(year, month) {
        const result = [];
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);

        // Pad with days from prev month
        const startDayOfWeek = firstDay.getDay(); // 0 is Sunday
        for (let i = 0; i < startDayOfWeek; i++) {
            result.push({ type: 'empty' });
        }

        // Days of current month
        for (let i = 1; i <= lastDay.getDate(); i++) {
            const current = new Date(year, month, i);
            result.push({
                type: 'day',
                date: current,
                dayNumber: i,
                dateString: this.formatDateKey(current),
                isToday: this.isSameDate(current, new Date()),
                isSunday: current.getDay() === 0
            });
        }

        return result;
    },

    formatDateKey(date) {
        // YYYY-MM-DD format
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    },

    isSameDate(d1, d2) {
        return d1.getFullYear() === d2.getFullYear() &&
            d1.getMonth() === d2.getMonth() &&
            d1.getDate() === d2.getDate();
    },

    getFriendlyDate(date) {
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        return date.toLocaleDateString('en-US', options);
    }
};
