const grid = document.getElementById("nodeGrid");

nodes.forEach((node, index) => {
  const card = document.createElement("a");
  card.className = "node-card";
  card.href = node.path;
  card.innerHTML = `
    <div class="node-number">${String(index + 1).padStart(3, "0")} / NODE</div>
    <div class="node-shape">${node.symbol}</div>
    <div>
      <div class="node-title">${node.name}</div>
      <div class="node-desc">${node.description}</div>
      <div class="node-open">OPEN ↗</div>
    </div>
  `;
  grid.appendChild(card);
});
