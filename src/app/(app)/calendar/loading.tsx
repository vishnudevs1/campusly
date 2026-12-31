export default function CalendarLoading() {
  return (
    <div className="page page-calendar" data-testid="calendar-skeleton" aria-busy="true" aria-label="Loading calendar">
      <div className="cal-toolbar">
        <div className="skeleton cal-skel-title" />
        <div className="cal-nav">
          <div className="skeleton cal-skel-btn" />
          <div className="skeleton cal-skel-btn" />
          <div className="skeleton cal-skel-btn" />
        </div>
      </div>
      <div className="cal-weekdays">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((label) => (
          <div key={label} className="caption muted">
            {label}
          </div>
        ))}
      </div>
      <div className="cal-grid">
        {Array.from({ length: 35 }, (_, index) => (
          <div key={index} className="cal-day cal-day-skel">
            <div className="skeleton cal-skel-num" />
            <div className="skeleton cal-skel-chip" />
          </div>
        ))}
      </div>
      <div className="cal-agenda card">
        <div className="skeleton cal-skel-title" />
        <div className="skeleton cal-skel-row" />
        <div className="skeleton cal-skel-row" />
      </div>
    </div>
  );
}
