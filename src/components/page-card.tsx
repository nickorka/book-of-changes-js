"use client";

/**
 * Page card wrapper - replicates the nested Streamlit containers used on
 * every page:  st.container(key='out_container') > st.container(key='my_main_container')
 * with the matching translucent styles injected by st.html() in the original.
 */

export function PageCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`boc-out-container ${className}`}>
      <div className="boc-main-container">{children}</div>
    </div>
  );
}
