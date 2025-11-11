// Setup
const mainCanvas = document.getElementById('graphCanvas');
const mainCtx = mainCanvas.getContext('2d');
const dissociateBtn = document.getElementById('dissociateBtn');
const dissociationCards = document.getElementById('dissociation-cards');

// Set canvas size
mainCanvas.width = 800;
mainCanvas.height = 500;

// Graph data
let nodes = [];
let edges = [];
let nextNodeId = 1;
let selectedNodeForEdge = null; 

// --- Dragging State Variables ---
let isDragging = false;
let draggedNode = null;
let dragOffsetX = 0;
let dragOffsetY = 0;
let wasDragging = false; 
// ----------------------------------------

// Node/Edge properties (STRICT TWO-TONE PALETTE)
const NODE_RADIUS = 18; 
const NODE_COLOR = '#c5d86d'; 
const EDGE_COLOR = '#f0f0f0'; 
const HIGHLIGHT_COLOR = '#c5d86d'; 
const CARD_SIZE = 250; 
const NODE_SEPARATION_PAD = 15; 


// --- Utility Functions for Graph Identification (MODIFIED) ---

function isCompleteGraph(graphNodes, graphEdges) {
    const n = graphNodes.length;
    if (n <= 1) return false;

    // Total edges in a complete graph Kn is n * (n - 1) / 2
    const requiredEdges = n * (n - 1) / 2;
    
    // Check if it's a Complete Graph by node count and edge count
    const isK_n = graphEdges.length === requiredEdges;

    if (isK_n) {
        // Check for K5 specifically (which is non-planar and a common decomposition stop point)
        if (n === 5) {
            alert("Dissociation stopped: Graph is a Complete Graph K5. K5 is non-planar (by Kuratowski's theorem), which often serves as a stopping point in decomposition.");
            return true;
        }
        
        // Check for general Kn (which is a known chromatic polynomial)
        alert("Dissociation stopped: Graph is a Complete Graph (Kn). The chromatic polynomial is known.");
        return true;
    }

    return false;
}

// --- Connectivity Check (NEW) ---

function getAdjacencyList(graphNodes, graphEdges) {
    const adj = new Map();
    // Initialize map with all node IDs
    graphNodes.forEach(node => adj.set(String(node.id), new Set()));

    // Populate the adjacency sets
    graphEdges.forEach(edge => {
        // Ensure the nodes exist and are not null before accessing properties
        if (edge.start && edge.end) {
            adj.get(String(edge.start.id)).add(String(edge.end.id));
            adj.get(String(edge.end.id)).add(String(edge.start.id));
        }
    });
    return adj;
}

function isConnected(graphNodes, graphEdges) {
    if (graphNodes.length <= 1) return true;
    if (graphEdges.length === 0 && graphNodes.length > 1) return false;

    const adj = getAdjacencyList(graphNodes, graphEdges);
    // Use String() conversion for contracted node IDs (e.g., "1+2")
    const startNodeId = String(graphNodes[0].id);
    const visited = new Set();
    const queue = [startNodeId];
    
    visited.add(startNodeId);

    while (queue.length > 0) {
        const uId = queue.shift();
        adj.get(uId).forEach(vId => {
            if (!visited.has(vId)) {
                visited.add(vId);
                queue.push(vId);
            }
        });
    }

    // If the number of visited nodes equals the total number of nodes, it's connected
    return visited.size === graphNodes.length;
}


// --- Core Drawing Function (Reusable) ---

function drawGraph(canvas, ctx, graphNodes, graphEdges, highlightedEdge = null) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. Draw Edges
    graphEdges.forEach(edge => {
        if (!edge.start || !edge.end) return;
        
        ctx.beginPath();
        ctx.strokeStyle = (edge === highlightedEdge) ? HIGHLIGHT_COLOR : EDGE_COLOR; 
        ctx.lineWidth = (edge === highlightedEdge) ? 4 : 2;
        ctx.moveTo(edge.start.x, edge.start.y);
        ctx.lineTo(edge.end.x, edge.end.y);
        ctx.stroke();
        ctx.closePath();
    });

    // 2. Draw Nodes
    graphNodes.forEach(node => {
        const isSelectedForEdge = selectedNodeForEdge && String(node.id) === String(selectedNodeForEdge.id);
        
        ctx.beginPath();
        ctx.arc(node.x, node.y, NODE_RADIUS, 0, Math.PI * 2);
        
        ctx.fillStyle = isSelectedForEdge ? EDGE_COLOR : NODE_COLOR; 
        ctx.fill();
        
        ctx.strokeStyle = '#333'; 
        ctx.lineWidth = 1; 
        ctx.stroke();

        // Draw Node ID
        ctx.fillStyle = '#1a1a1a'; 
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 10px Arial'; 
        ctx.fillText(node.id, node.x, node.y);
        ctx.closePath();
    });
}

function redraw() {
    drawGraph(mainCanvas, mainCtx, nodes, edges);
    dissociateBtn.disabled = edges.length === 0;
}

// --- Dissociation Logic (MODIFIED) ---

function dissociateGraph() {
    if (edges.length === 0) return;

    // 1. Check for Known Graphs (Kn and K5)
    if (isCompleteGraph(nodes, edges)) {
        return;
    }
    
    // 2. Check for Disconnected Graph
    if (!isConnected(nodes, edges)) {
        alert("Dissociation stopped: The graph is already disconnected. Decompose the connected components separately, as $\\chi(G_1 \\cup G_2) = \\chi(G_1) \\chi(G_2)$ is known.");
        return;
    }

    // 3. Find a non-bridge edge 'e'
    let edge_e = null;
    let attempts = 0;
    const initialEdgesCount = edges.length;

    while (edge_e === null && attempts < initialEdgesCount) {
        const randomIndex = Math.floor(Math.random() * edges.length);
        const potential_e = edges[randomIndex];
        attempts++;

        // Check G - e for connectivity
        const g_minus_e_edges_check = edges.filter(e => e !== potential_e);
        
        if (isConnected(nodes, g_minus_e_edges_check)) {
            // Found a non-bridge edge
            edge_e = potential_e;
            break; 
        }
    }

    // If no non-bridge edge was found, the graph is a tree or similar structure.
    if (!edge_e) {
         alert("Dissociation stopped: All remaining edges are **bridges**. The graph is a **tree** or a cycle with branches. $\\chi(T, \\lambda) = \\lambda(\\lambda-1)^{n-1}$ is known.");
         return;
    }
    
    // --- Perform Dissociation (Deletion/Contraction) on edge_e ---
    drawGraph(mainCanvas, mainCtx, nodes, edges, edge_e);
    dissociationCards.innerHTML = '';

    // G - e (Deletion)
    const g_minus_e_edges = edges.filter(e => e !== edge_e);
    const g_minus_e_nodes = nodes; 
    createAndDrawCard('G - e (Deletion)', g_minus_e_nodes, g_minus_e_edges, CARD_SIZE);

    // G / e (Contraction)
    const u = edge_e.start;
    const v = edge_e.end;
    const contractedNode = {
        id: `${u.id}+${v.id}`, // Combined ID for the new contracted node
        x: (u.x + v.x) / 2,
        y: (u.y + v.y) / 2
    };

    const g_slash_e_nodes = nodes
        .filter(n => String(n.id) !== String(u.id) && String(n.id) !== String(v.id))
        .concat(contractedNode);

    const g_slash_e_edges = [];
    
    edges.forEach(edge => {
        if (edge === edge_e) return; 

        let start = edge.start;
        let end = edge.end;
        
        // Replace u or v with the contracted node
        if (String(start.id) === String(u.id) || String(start.id) === String(v.id)) start = contractedNode;
        if (String(end.id) === String(u.id) || String(end.id) === String(v.id)) end = contractedNode;

        // Skip self-loops resulting from contraction
        if (start.id === end.id) return; 

        // Skip parallel edges resulting from contraction
        const exists = g_slash_e_edges.some(e => 
            (e.start.id === start.id && e.end.id === end.id) ||
            (e.start.id === end.id && e.end.id === start.id)
        );

        if (!exists) {
            g_slash_e_edges.push({ start, end });
        }
    });

    createAndDrawCard('G / e (Contraction)', g_slash_e_nodes, g_slash_e_edges, CARD_SIZE);
}

// --- Card Drawing, Loading, and Utility Functions (Unchanged) ---

function createAndDrawCard(title, graphNodes, graphEdges, size) {
    const card = document.createElement('div');
    card.className = 'graph-card';
    card.innerHTML = `<h3>${title}</h3>`;

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    card.appendChild(canvas);
    
    const ctx = canvas.getContext('2d');
    
    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;
    if (graphNodes.length > 0) {
        graphNodes.forEach(n => {
            minX = Math.min(minX, n.x);
            minY = Math.min(minY, n.y);
            maxX = Math.max(maxX, n.x);
            maxY = Math.max(maxY, n.y);
        });
    } else {
        dissociationCards.appendChild(card);
        drawGraph(canvas, ctx, [], []);
        
        canvas.graphData = { nodes: [], edges: [] };
        canvas.addEventListener('dblclick', loadGraphFromCard); 
        return;
    }

    const graphWidth = maxX - minX;
    const graphHeight = maxY - minY;
    
    const requiredWidth = graphWidth + (2 * NODE_RADIUS) + (graphNodes.length * NODE_SEPARATION_PAD);
    const requiredHeight = graphHeight + (2 * NODE_RADIUS) + (graphNodes.length * NODE_SEPARATION_PAD);
    
    let scaleX = (size - 2 * NODE_RADIUS) / requiredWidth;
    let scaleY = (size - 2 * NODE_RADIUS) / requiredHeight;
    const finalScale = Math.min(scaleX, scaleY, 1); 

    const scaledGraphWidth = graphWidth * finalScale;
    const scaledGraphHeight = graphHeight * finalScale;
    
    const translateX = (size - scaledGraphWidth) / 2 - (minX * finalScale);
    const translateY = (size - scaledGraphHeight) / 2 - (minY * finalScale);


    const scaledNodes = graphNodes.map(n => ({
        ...n,
        x: n.x * finalScale + translateX,
        y: n.y * finalScale + translateY,
    }));

    const nodeMap = new Map(scaledNodes.map(n => [String(n.id), n]));
    const scaledEdges = graphEdges.map(e => ({
        start: nodeMap.get(String(e.start.id)),
        end: nodeMap.get(String(e.end.id))
    })).filter(e => e.start && e.end); 
    
    drawGraph(canvas, ctx, scaledNodes, scaledEdges);
    dissociationCards.appendChild(card);
    
    canvas.graphData = {
        nodes: graphNodes, 
        edges: graphEdges
    };
    
    canvas.addEventListener('dblclick', loadGraphFromCard);
}

function loadGraphFromCard(event) {
    const canvas = event.currentTarget; 
    const data = canvas.graphData;
    
    if (data) {
        nodes = data.nodes;
        edges = data.edges;
        
        dissociationCards.innerHTML = '';
        
        let maxId = 0;
        nodes.forEach(n => {
            if (typeof n.id === 'number' || /^\d+$/.test(String(n.id))) {
                 maxId = Math.max(maxId, parseInt(n.id));
            }
        });
        nextNodeId = maxId + 1;
        
        selectedNodeForEdge = null;
        redraw();
    }
}


function getNodeAtCoordinates(x, y) {
    for (let node of nodes) {
        const distance = Math.sqrt((x - node.x) ** 2 + (y - node.y) ** 2);
        if (distance < NODE_RADIUS) {
            return node;
        }
    }
    return null;
}

function getCanvasCoordinates(event) {
    const rect = mainCanvas.getBoundingClientRect();
    return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
    };
}

// --- Event Handlers (Click and Drag Logic) ---

mainCanvas.addEventListener('mousedown', (event) => {
    const coords = getCanvasCoordinates(event);
    const clickedNode = getNodeAtCoordinates(coords.x, coords.y);

    if (clickedNode) {
        isDragging = true;
        draggedNode = clickedNode;
        dragOffsetX = coords.x - clickedNode.x;
        dragOffsetY = coords.y - clickedNode.y;
        mainCanvas.style.cursor = 'grabbing';
        wasDragging = false; 
    }
    event.preventDefault();
});

mainCanvas.addEventListener('mousemove', (event) => {
    if (!isDragging) return;

    const coords = getCanvasCoordinates(event);
    draggedNode.x = coords.x - dragOffsetX;
    draggedNode.y = coords.y - dragOffsetY;
    wasDragging = true; 
    
    redraw();
});

mainCanvas.addEventListener('mouseup', (event) => {
    if (isDragging) {
        isDragging = false;
        draggedNode = null;
        mainCanvas.style.cursor = 'default';
        dissociationCards.innerHTML = ''; 
        redraw();
        return;
    }
});

mainCanvas.addEventListener('click', (event) => {
    if (wasDragging) {
        wasDragging = false;
        return;
    }
    
    const coords = getCanvasCoordinates(event);
    const clickedNode = getNodeAtCoordinates(coords.x, coords.y);

    if (clickedNode) {
        if (!selectedNodeForEdge) {
            selectedNodeForEdge = clickedNode;
        } else if (selectedNodeForEdge.id !== clickedNode.id) {
            
            // Use String() for comparison to handle contracted nodes
            const exists = edges.some(e => 
                (String(e.start.id) === String(selectedNodeForEdge.id) && String(e.end.id) === String(clickedNode.id)) ||
                (String(e.start.id) === String(clickedNode.id) && String(e.end.id) === String(selectedNodeForEdge.id))
            );

            if (!exists) {
                const newEdge = {
                    start: selectedNodeForEdge,
                    end: clickedNode
                };
                edges.push(newEdge);
            }

            selectedNodeForEdge = null; 
        } else {
            selectedNodeForEdge = null;
        }
    } else {
        if (selectedNodeForEdge) {
            selectedNodeForEdge = null;
        } else {
            const newNode = {
                id: nextNodeId++,
                x: coords.x,
                y: coords.y
            };
            nodes.push(newNode);
        }
    }

    dissociationCards.innerHTML = ''; 
    redraw();
});

// Button Click Event
dissociateBtn.addEventListener('click', dissociateGraph);

// Initial draw
window.onload = function() {
    redraw();
};
