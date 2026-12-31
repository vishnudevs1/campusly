export default function StartupsLoading() {
  return (
    <div className="page page-startups" data-testid="startup-skeleton">
      <div className="startup-skel startup-skel-title" />
      <div className="startup-skel startup-skel-search" />
      <div className="startup-skel startup-skel-hero" />
      <div className="startup-grid">
        <div className="startup-skel startup-skel-card" />
        <div className="startup-skel startup-skel-card" />
        <div className="startup-skel startup-skel-card" />
      </div>
    </div>
  );
}
