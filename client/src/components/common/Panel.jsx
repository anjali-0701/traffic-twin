/**
 * Panel — a titled glass container used across the app.
 */
export default function Panel({ title, eyebrow, icon: Icon, right, children, style }) {
  return (
    <section className="panel" style={style}>
      {(title || eyebrow || right) && (
        <div className="panel-head">
          <div>
            {eyebrow && <div className="eyebrow">{eyebrow}</div>}
            {title && (
              <h3>
                {Icon && <Icon size={17} />}
                {title}
              </h3>
            )}
          </div>
          {right}
        </div>
      )}
      <div className="panel-body">{children}</div>
    </section>
  );
}
