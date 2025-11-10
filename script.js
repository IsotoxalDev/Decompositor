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


// --- Utility Functions for Graph Identification (NEW) ---

function isCompleteGraph(graphNodes, graphEdges) {
    const n = graphNodes.length;
    if (n <= 1) return true; // K0, K1 are complete
    
    // Total edges in a complete graph Kn is n * (n - 1) / 2
    const requiredEdges = n * (n - 1) / 2;
    
    // Due to the way contraction creates composite IDs, we only check the count
    // This is a weak check, but best without complex adjacency matrix reconstruction.
    return graphEdges.length === requiredEdges;
}

function isBipartiteGraph(graphNodes, graphEdges) {
    if (graphNodes.length === 0) return true;
    
    // Uses Breadth-First Search (BFS) for 2-coloring
    const color = new Map(); // Stores 0 or 1 for the color partition
    const adjacency = new Map();

    // 1. Build Adjacency List
    graphNodes.forEach(node => adjacency.set(node.id, []));
    graphEdges.forEach(edge => {
        adjacency.get(edge.start.id).push(edge.end.id);
        adjacency.get(edge.end.id).push(edge.start.id);
    });

    // 2. Perform BFS traversal
    for (const startNode of graphNodes) {
        if (!color.has(startNode.id)) {
            const queue = [startNode.id];
            color.set(startNode.id, 0); // Start coloring with color 0

            while (queue.length > 0) {
                const uId = queue.shift();
                const uColor = color.get(uId);

                for (const vId of adjacency.get(uId)) {
                    if (!color.has(vId)) {
                        color.set(vId, 1 - uColor); // Color neighbor with the opposite color
                        queue.push(vId);
                    } else if (color.get(vId) === uColor) {
                        // Found an edge connecting two nodes of the same color
                        return false; // Not bipartite
                    }
                }
            }
        }
    }
    return true; // Successfully 2-colored
}


// --- Core Drawing Function (Reusable) ---

function drawGraph(canvas, ctx, graphNodes, graphEdges, highlightedEdge = null) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. Draw Edges
    graphEdges.forEach(edge => {
        if (!edge.start || !edge.end) return;
        
        ctx.beginPath();
        ctx.strokeStyle = (edge === highlightedEdge) ? '#f0f0f0' : EDGE_COLOR; 
        ctx.lineWidth = (edge === highlightedEdge) ? 4 : 2;
        ctx.moveTo(edge.start.x, edge.start.y);
        ctx.lineTo(edge.end.x, edge.end.y);
        ctx.stroke();
        ctx.closePath();
    });

    // 2. Draw Nodes
    graphNodes.forEach(node => {
        const isSelectedForEdge = selectedNodeForEdge && node.id === selectedNodeForEdge.id;
        
        ctx.beginPath();
        ctx.arc(node.x, node.y, NODE_RADIUS, 0, Math.PI * 2);
        
        ctx.fillStyle = isSelectedForEdge ? '#f0f0f0' : NODE_COLOR; 
        ctx.fill();
        
        ctx.strokeStyle = '#333'; 
        ctx.lineWidth = 1; 
        ctx.stroke();

        // Draw Node ID
        ctx.fillStyle = isSelectedForEdge ? '#1a1a1a' : '#1a1a1a'; 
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

    // --- CHECK FOR KNOWN GRAPHS (NEW) ---
    if (isCompleteGraph(nodes, edges)) {
        alert("Dissociation stopped: Graph is Complete (Kn). Chromatic polynomial is known.");
        return;
    }
    if (isBipartiteGraph(nodes, edges)) {
        alert("Dissociation stopped: Graph is Bipartite. Chromatic polynomial is known.");
        return;
    }
    // ------------------------------------

    const randomIndex = Math.floor(Math.random() * edges.length);
    const edge_e = edges[randomIndex];
    
    drawGraph(mainCanvas, mainCtx, nodes, edges, edge_e);
    dissociationCards.innerHTML = '';

    const g_minus_e_edges = edges.filter(e => e !== edge_e);
    const g_minus_e_nodes = nodes; 
    createAndDrawCard('G - e (Deletion)', g_minus_e_nodes, g_minus_e_edges, CARD_SIZE);

    const u = edge_e.start;
    const v = edge_e.end;
    const contractedNode = {
        id: `${u.id}+${v.id}`,
        x: (u.x + v.x) / 2,
        y: (u.y + v.y) / 2
    };

    const g_slash_e_nodes = nodes
        .filter(n => n !== u && n !== v)
        .concat(contractedNode);

    const g_slash_e_edges = [];
    
    edges.forEach(edge => {
        if (edge === edge_e) return; 

        let start = edge.start;
        let end = edge.end;
        
        if (start === u || start === v) start = contractedNode;
        if (end === u || end === v) end = contractedNode;

        if (start.id === end.id) return; 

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

    const nodeMap = new Map(scaledNodes.map(n => [n.id, n]));
    const scaledEdges = graphEdges.map(e => ({
        start: nodeMap.get(e.start.id),
        end: nodeMap.get(e.end.id)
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
            if (typeof n.id === 'number' || /^\d+$/.test(n.id)) {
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
            
            const exists = edges.some(e => 
                (e.start.id === selectedNodeForEdge.id && e.end.id === clickedNode.id) ||
                (e.start.id === clickedNode.id && e.end.id === selectedNodeForEdge.id)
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
