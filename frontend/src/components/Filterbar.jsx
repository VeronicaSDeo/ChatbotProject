import React from "react";
import { SlidersHorizontal } from "lucide-react";

const FilterBar = ({ total }) => (
  <div style={styles.bar}>
    <div style={styles.inner}>
      <SlidersHorizontal size={16} color="#475569"/>
      <span style={styles.label}>All Providers</span>
      <span style={styles.count}>{total} found</span>
    </div>
  </div>
);

const styles = {
  bar:   { background:"#fff",borderBottom:"1px solid #e2e8f0",padding:"10px 0",position:"sticky",top:64,zIndex:90 },
  inner: { maxWidth:1280,margin:"0 auto",padding:"0 24px",display:"flex",alignItems:"center",gap:8 },
  label: { fontSize:14,fontWeight:600,color:"#0f172a" },
  count: { fontSize:13,color:"#94a3b8" },
};

export default FilterBar;