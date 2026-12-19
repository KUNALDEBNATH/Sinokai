(function () {
  "use strict";

  var mount = document.getElementById("architectureDiagram");
  if (!mount) return;

  var svgNamespace = "http://www.w3.org/2000/svg";
  var sourceNodes = [
    {
      id: "requirements", kind: "requirements", title: "CLIENT REQUIREMENTS", stage: "Stage 1 · Client requirements",
      display: ["Goals · domain · languages", "Needs · limits · budget"],
      desktop: { x: 20, y: 34, w: 180, h: 62 }, mobile: { y: 32, h: 82 },
      what: "The client defines business objectives, industry and domain requirements, target languages, desired model capabilities, latency, security, deployment, and budget constraints.",
      why: "These requirements shape a model and data strategy that fits the client's actual purpose rather than a generic benchmark.",
      methods: "Discovery, use-case definition, risk and data review, and measurable acceptance criteria.",
      output: "A clear specification for assessing and designing a client-specific foundation model."
    },
    {
      id: "assessment", kind: "design", title: "TECHNICAL ASSESSMENT", stage: "Stage 1 · Client requirements",
      display: ["Data · scale · feasibility", "Scope · success criteria"],
      desktop: { x: 220, y: 34, w: 180, h: 62 }, mobile: { y: 132, h: 82 },
      what: "Assess available data, permissions, domain coverage, delivery constraints, and whether a foundation model trained from scratch is justified.",
      why: "The training plan, data needs, compute requirements, and evaluation approach must be credible before work proceeds.",
      methods: "Data readiness and governance review, capability analysis, architecture planning, and resource feasibility.",
      output: "A scoped model-development plan and criteria used by the parallel engineering work."
    },
    {
      id: "specification", kind: "design", title: "MODEL SPECIFICATION", stage: "Stage 1 · Client requirements",
      display: ["Capabilities · context", "Training · evaluation"],
      desktop: { x: 420, y: 34, w: 180, h: 62 }, mobile: { y: 232, h: 82 },
      what: "Define the custom model's intended capabilities, language coverage, context needs, training objectives, safety constraints, and evaluation plan.",
      why: "The specification aligns the data, model architecture, compute, and evaluation decisions.",
      methods: "Capability taxonomy, tokenizer and context planning, training objectives, risk controls, and acceptance tests.",
      output: "The specification fans into three parallel preparations: data, architecture, and compute."
    },
    {
      id: "data", kind: "data", title: "A · DATA ENGINEERING", stage: "Stage 1 · Parallel model preparation",
      display: ["Curate · clean · govern", "Licensed domain data"],
      desktop: { x: 20, y: 128, w: 180, h: 62 }, mobile: { y: 352, h: 82 },
      what: "Collect permitted general and domain-specific training material, then extract, normalize, deduplicate, filter, govern, and prepare training splits.",
      why: "The model learns from the corpus. Data rights, quality, representativeness, and sensitive information handling are fundamental.",
      methods: "Licensed dataset acquisition, domain corpus creation, extraction and cleaning, quality and contamination filtering, deduplication, governance, and PII removal.",
      output: "A governed training dataset joins the architecture and compute plans at pre-training."
    },
    {
      id: "architecture", kind: "model", title: "B · MODEL ARCHITECTURE", stage: "Stage 1 · Parallel model preparation",
      display: ["Transformer · tokenizer", "Layers · context · encoding"],
      desktop: { x: 220, y: 128, w: 180, h: 62 }, mobile: { y: 452, h: 82 },
      what: "Design a transformer architecture and tokenizer suited to the specified client capabilities and deployment constraints.",
      why: "Architecture and tokenizer choices determine how text is represented, how capacity is allocated, and how the model is trained.",
      methods: "Decoder-only or encoder/decoder selection, layer and attention-head counts, hidden dimensions, context length, positional encoding, and vocabulary construction.",
      output: "A model configuration and tokenizer specification for initializing and training the foundation model."
    },
    {
      id: "compute", kind: "compute", title: "C · COMPUTE INFRASTRUCTURE", visualTitle: "C · COMPUTE", stage: "Stage 1 · Parallel model preparation",
      display: ["GPU · distributed training", "Storage · checkpoints"],
      desktop: { x: 420, y: 128, w: 180, h: 62 }, mobile: { y: 552, h: 82 },
      what: "Plan the training environment, hardware, distributed execution, memory, data movement, and durable checkpoint storage.",
      why: "Training needs a reliable path to process data, synchronize gradients, recover from interruptions, and preserve model state.",
      methods: "GPU cluster planning, data/model parallelism, memory optimization, storage and checkpoint infrastructure, and reproducible environment configuration.",
      output: "A configured training platform receives the data and model configuration."
    },
    {
      id: "pretraining", kind: "training", title: "STAGE 2 · FROM-SCRATCH PRE-TRAINING", stage: "Stage 2 · Foundation-model training",
      display: ["Initialize → tokenize", "Transformer pre-training", "Learn · update · checkpoint"],
      desktop: { x: 140, y: 228, w: 340, h: 74 }, mobile: { y: 652, h: 100 },
      what: "Initialize model parameters, tokenize the prepared corpus, and train the transformer through repeated next-token prediction.",
      why: "This creates the client-specific foundation model from scratch; it is not merely inference over a prompt or fine-tuning a pre-existing model.",
      methods: "Token embeddings and positional information, transformer self-attention and feed-forward blocks, loss calculation, backpropagation, gradient updates, distributed training, and checkpointing.",
      output: "A checkpointed custom foundation model. Training repeats against the defined objectives, then the candidate is evaluated."
    },
    {
      id: "evaluation", kind: "evaluation", title: "MODEL EVALUATION", stage: "Stage 3 · Evaluation gate",
      display: ["Quality · domain · safety", "Speed · security · cost"],
      desktop: { x: 100, y: 342, w: 240, h: 62 }, mobile: { y: 778, h: 82 },
      what: "Measure the custom model against the client's stated capability, domain, language, safety, security, and operational requirements.",
      why: "A model should move to a client-data RAG integration only after evidence shows it meets the agreed requirements.",
      methods: "Benchmark and reasoning tests, domain accuracy, hallucination and safety assessment, security testing, red-team exercises, latency, throughput, and resource profiling.",
      output: "Results reach a decision gate. Gaps loop back to relevant data or training work."
    },
    {
      id: "decision", kind: "decision", title: "MEETS REQUIREMENTS?", stage: "Stage 3 · Evaluation gate",
      display: ["YES → RAG", "NO → improve"],
      desktop: { x: 380, y: 342, w: 220, h: 62 }, mobile: { y: 878, h: 82 },
      what: "Compare evaluation results with the acceptance criteria established in the model specification.",
      why: "This gate makes iterative model development explicit and prevents an unevaluated candidate from being represented as ready.",
      methods: "Review quality, safety, security, latency, and resource use against the client's requirements.",
      output: "YES connects the validated model to the RAG application. NO returns relevant data and training stages for improvement."
    },
    {
      id: "database", kind: "data", title: "CLIENT DATABASE", stage: "RAG · Knowledge preparation",
      display: ["Company data", "Approved sources"],
      desktop: { x: 20, y: 430, w: 180, h: 62 }, mobile: { y: 978, h: 82 },
      what: "Connect approved company databases and knowledge sources that the client wants the LLM to use at answer time.",
      why: "The database supplies current client-specific facts without requiring every record to be encoded into model weights.",
      methods: "Scoped connectors, read permissions, source selection, access policies, and a defined refresh strategy.",
      output: "Authorized source content enters document processing and indexing."
    },
    {
      id: "preprocessing", kind: "data", title: "PARSE · CLEAN · CHUNK", stage: "RAG · Knowledge preparation",
      display: ["Parse · chunk", "Metadata · permissions"],
      desktop: { x: 220, y: 430, w: 180, h: 62 }, mobile: { y: 1078, h: 82 },
      what: "Extract and normalize source content, create retrieval-sized chunks, and preserve metadata and permission information.",
      why: "Useful retrieval depends on coherent passages, source traceability, and respecting access boundaries.",
      methods: "Format-specific parsing, normalization, deduplication, chunking, metadata enrichment, and permission tagging.",
      output: "Traceable chunks are embedded and added to a searchable index."
    },
    {
      id: "index", kind: "index", title: "EMBEDDINGS + INDEX", stage: "RAG · Knowledge preparation",
      display: ["Embeddings · hybrid search", "Refreshable index"],
      desktop: { x: 420, y: 430, w: 180, h: 62 }, mobile: { y: 1178, h: 82 },
      what: "Represent chunks with embeddings and make them searchable in a vector or hybrid index alongside useful metadata.",
      why: "The index lets retrieval find relevant client records without sending the entire database to the language model.",
      methods: "Embedding generation, vector similarity, keyword search, metadata filters, index versioning, and controlled incremental refresh.",
      output: "A searchable, refreshable knowledge index is queried alongside each authorized user question."
    },
    {
      id: "question", kind: "query", title: "USER QUESTION + IDENTITY", visualTitle: "USER QUERY + ACCESS", stage: "RAG · Live question",
      display: ["User query", "Identity · permissions"],
      desktop: { x: 20, y: 514, w: 180, h: 62 }, mobile: { y: 1278, h: 82 },
      what: "Receive a user question with the authenticated identity and any relevant conversation context.",
      why: "The system must determine which records the user is allowed to see before retrieving or generating an answer.",
      methods: "Authentication context, query normalization, tenant and document-level access filters, and query embedding.",
      output: "A permission-aware query is sent to retrieval."
    },
    {
      id: "retrieval", kind: "retrieval", title: "SECURE RETRIEVAL + RERANK", visualTitle: "SECURE RETRIEVAL", stage: "RAG · Live question",
      display: ["Search · filter · rerank", "Authorized evidence"],
      desktop: { x: 220, y: 514, w: 180, h: 62 }, mobile: { y: 1378, h: 82 },
      what: "Search the index for relevant passages, enforce permissions, and rank the strongest evidence for the question.",
      why: "High-relevance, access-checked context is more useful and safer than sending broad database contents to the model.",
      methods: "Hybrid vector and lexical retrieval, metadata and access-control filters, ranking or reranking, and a bounded result set.",
      output: "A compact set of authorized source passages is assembled into model context."
    },
    {
      id: "context", kind: "retrieval", title: "CONTEXT ASSEMBLY", stage: "RAG · Grounded generation",
      display: ["Relevant passages", "Source citations"],
      desktop: { x: 420, y: 514, w: 180, h: 62 }, mobile: { y: 1478, h: 82 },
      what: "Select and arrange retrieved passages with their source references into the custom model's available context window.",
      why: "The model needs concise evidence that fits its context limit and can be traced back to the source records.",
      methods: "Top-ranked chunk selection, token-budget management, prompt/context assembly, and source provenance.",
      output: "The user's question and relevant database context are supplied to the custom foundation model."
    },
    {
      id: "llm", kind: "training", title: "CUSTOM LLM GENERATION", visualTitle: "CUSTOM LLM ANSWER", stage: "RAG · Grounded generation",
      display: ["Custom foundation model", "Generate from evidence"],
      desktop: { x: 420, y: 598, w: 180, h: 62 }, mobile: { y: 1578, h: 82 },
      what: "Use the custom foundation model to answer the user's question with the retrieved client evidence in its prompt context.",
      why: "The model provides the language and task capability; RAG supplies current private facts from the authorized database.",
      methods: "Structured prompt construction, context-aware generation, output constraints, and model inference.",
      output: "A candidate answer and its supporting source references proceed to grounding checks."
    },
    {
      id: "verify", kind: "evaluation", title: "GROUNDING + CITATION CHECK", visualTitle: "GROUNDING + CITATIONS", stage: "RAG · Answer validation",
      display: ["Grounding · citations", "Fallback if uncertain"],
      desktop: { x: 220, y: 598, w: 180, h: 62 }, mobile: { y: 1678, h: 82 },
      what: "Check that the response is supported by retrieved evidence and attach source citations where available.",
      why: "Retrieval can fail or provide incomplete evidence; the system should avoid presenting unsupported claims as sourced facts.",
      methods: "Source attribution, grounding checks, response policies, and an appropriate fallback when evidence is insufficient.",
      output: "A grounded response with traceable sources is returned to the user."
    },
    {
      id: "answer", kind: "output", title: "GROUNDED RESPONSE", stage: "RAG · Answer delivery",
      display: ["Cited business answers", "Permission-aware delivery"],
      desktop: { x: 20, y: 598, w: 180, h: 62 }, mobile: { y: 1778, h: 82 },
      what: "Deliver the response and its supporting citations to the user through the chosen application.",
      why: "The purpose is to make the client's custom LLM useful on business questions while grounding answers in permitted company data.",
      methods: "Application response rendering, source links or references, and user feedback capture.",
      output: "User interactions and service telemetry feed ongoing monitoring and controlled improvements."
    },
    {
      id: "monitoring", kind: "production", title: "MONITOR · REFRESH · IMPROVE", visualTitle: "MONITOR + REFRESH", stage: "Production · Continuous operations",
      display: ["Quality · usage · latency", "Feedback · refresh"],
      desktop: { x: 20, y: 682, w: 180, h: 62 }, mobile: { y: 1878, h: 82 },
      what: "Monitor service behavior, latency, usage, errors, answer quality, user feedback, and whether indexed source data remains current.",
      why: "Client databases and business requirements change; operations need signals to maintain the RAG experience responsibly.",
      methods: "Observability, feedback review, index freshness checks, controlled re-indexing, version management, and evaluation regression checks.",
      output: "The maintained service combines the custom foundation model with a governed, refreshed client-data index."
    },
    {
      id: "service", kind: "production", title: "CUSTOM LLM + CLIENT-DATA RAG", visualTitle: "CUSTOM LLM + RAG", stage: "Current Sinokai offering",
      display: ["From-scratch model", "Client data via RAG"],
      desktop: { x: 220, y: 682, w: 180, h: 62 }, mobile: { y: 1978, h: 82 },
      what: "A client-specific foundation model paired with retrieval over the client's authorized database.",
      why: "This combines model capabilities developed for the client with relevant, current business information at answer time.",
      methods: "From-scratch foundation-model training, permission-aware retrieval, grounded generation, and ongoing monitoring.",
      output: "A custom enterprise LLM experience that answers client-domain questions using both learned model capability and retrieved company evidence."
    },
    {
      id: "future", kind: "future", title: "FUTURE ROADMAP", stage: "Future work · Not current scope",
      display: ["Agents · fine-tuning", "Future roadmap"],
      desktop: { x: 420, y: 682, w: 180, h: 62 }, mobile: { y: 2078, h: 82 },
      what: "Agent workflows and further model fine-tuning are possible future capabilities, not part of the current service represented by this architecture.",
      why: "The diagram should distinguish current client-specific foundation-model and RAG work from capabilities that may be developed later.",
      methods: "Future product planning and validation; no current agent or fine-tuning stage is implied.",
      output: "The present architecture remains focused on custom LLMs and authorized database RAG."
    }
  ];

  var sourceNodesById = Object.create(null);
  sourceNodes.forEach(function (node) { sourceNodesById[node.id] = node; });
  function reuseNode(sourceId, overrides) {
    return Object.assign({}, sourceNodesById[sourceId], overrides);
  }

  var nodes = [
    reuseNode("requirements", {
      title: "DEFINE",
      stage: "Stage 1 · Define",
      what: "Set business objectives, domain needs, model capabilities, languages, security, latency and budget.",
      why: "Clear requirements define what the custom model must learn and how success will be measured.",
      methods: "Client discovery, use-case definition, data and risk review, and acceptance criteria.",
      output: "A model specification for engineering and evaluation."
    }),
    {
      id: "engineer", kind: "design", title: "ENGINEER", stage: "Stage 2 · Parallel engineering",
      what: "Build three coordinated workstreams: data, model architecture and compute infrastructure.",
      why: "These workstreams progress in parallel and converge before foundation-model pre-training.",
      methods: "Prepare data, design the transformer and tokenizer, and configure distributed GPU training.",
      output: "Training-ready data, model configuration and compute."
    },
    reuseNode("data", {
      title: "DATA",
      stage: "Stage 2 · Engineer · Data",
      what: "Collect permitted data, clean and filter it, then prepare the corpus for tokenization.",
      why: "Data rights, quality and coverage shape what the model can learn.",
      methods: "Collection, extraction, cleaning, deduplication, filtering, governance and tokenization.",
      output: "A governed, tokenized training corpus."
    }),
    reuseNode("architecture", {
      id: "model",
      title: "MODEL",
      stage: "Stage 2 · Engineer · Model",
      what: "Design the transformer architecture, tokenizer and model parameters for the client's requirements.",
      why: "The architecture and vocabulary define how the foundation model represents and learns language.",
      methods: "Transformer design, tokenizer, context length, layers, attention heads and hidden dimensions.",
      output: "An initialized model configuration and tokenizer."
    }),
    reuseNode("compute", {
      title: "COMPUTE",
      stage: "Stage 2 · Engineer · Compute",
      what: "Prepare GPU infrastructure and distributed training systems.",
      why: "Training requires sufficient compute, memory, storage and resilient checkpointing.",
      methods: "GPU planning, distributed training, memory optimization and checkpoint storage.",
      output: "A configured training environment."
    }),
    reuseNode("pretraining", {
      title: "PRE-TRAIN",
      stage: "Stage 3 · Pre-train",
      what: "Initialize model weights and train on the prepared corpus through next-token prediction.",
      why: "This learns the custom foundation model from scratch; it is distinct from fine-tuning or inference.",
      methods: "Tokenization, transformer blocks, next-token loss, backpropagation, distributed updates and checkpoints.",
      output: "A pretrained model candidate for project-specific adaptation and evaluation."
    }),
    {
      id: "adapt", kind: "model", title: "ADAPT · IF NEEDED", stage: "Stage 4 · Optional adaptation",
      what: "Apply only the post-training work needed for the client's target domain, instructions or safety requirements.",
      why: "Adaptation is conditional; not every project needs every technique, and it is separate from training the foundation model from scratch.",
      methods: "Domain training, supervised fine-tuning, alignment and safety tuning, where needed.",
      output: "A candidate adapted to the agreed requirements, or the pretrained model if no adaptation is needed."
    },
    reuseNode("evaluation", {
      title: "VALIDATE",
      stage: "Stage 5 · Validate",
      what: "Evaluate accuracy, benchmarks, domain performance, safety and operational efficiency.",
      why: "Evidence against the requirements determines whether the model is ready to deploy.",
      methods: "Benchmarks, domain accuracy, safety, latency, throughput and resource checks.",
      output: "A deployment decision; gaps return to the relevant engineering, training or adaptation work."
    }),
    {
      id: "deployment", kind: "deployment", title: "DEPLOY", stage: "Stage 6 · Deploy",
      what: "Release the validated custom model in the client's chosen environment.",
      why: "The deployment must meet the client's security, control and integration needs.",
      methods: "Private cloud, on-premises infrastructure or authenticated API endpoints.",
      output: "A secured, versioned model service connected to the client application and RAG inference pipeline."
    },
    reuseNode("monitoring", {
      id: "operations",
      title: "OPERATE",
      stage: "Stage 7 · Operate",
      what: "Monitor and improve both the deployed model service and the RAG inference pipeline.",
      why: "Quality, usage, latency, errors and source freshness need ongoing attention.",
      methods: "Monitoring, feedback, versioning, controlled updates and regression checks.",
      output: "A maintained service; refreshed documents update the retrieval index, not the model weights."
    }),
    reuseNode("database", {
      id: "ragData",
      title: "CLIENT DATA",
      stage: "RAG · Offline indexing",
      what: "Select authorized client documents and knowledge sources for retrieval.",
      why: "RAG provides current client information separately from foundation-model training.",
      methods: "Authorized source connections and offline document processing.",
      output: "Approved documents are parsed and chunked for indexing."
    }),
    reuseNode("preprocessing", {
      id: "ragProcess",
      title: "PROCESS · CHUNK",
      stage: "RAG · Offline indexing",
      what: "Parse documents, normalize content and split it into traceable chunks.",
      why: "Well-formed chunks improve retrieval while preserving source and access metadata.",
      methods: "Parsing, chunking, metadata and permission tagging.",
      output: "Prepared chunks ready for embedding."
    }),
    reuseNode("index", {
      id: "ragIndex",
      title: "EMBED · INDEX",
      stage: "RAG · Offline indexing",
      what: "Create embeddings and index chunks for semantic and keyword search.",
      why: "The index makes authorized client information retrievable at answer time without retraining the LLM.",
      methods: "Embedding generation, vector indexing, metadata filters and index refresh.",
      output: "Indexed chunks are stored in the vector database."
    }),
    {
      id: "vectorDb", kind: "data", title: "VECTOR DB", stage: "RAG · Offline indexing",
      what: "Store searchable embeddings, source references and access metadata.",
      why: "The database supplies relevant evidence to the live retrieval path.",
      methods: "Vector search, metadata filters and index versioning.",
      output: "Authorized passages are available for real-time retrieval."
    },
    reuseNode("question", {
      id: "query",
      title: "USER QUERY",
      stage: "RAG · Real-time retrieval",
      what: "Receive a question with the authenticated user's identity and permissions.",
      why: "Access rules must be enforced before client data is returned to the model.",
      methods: "Query normalization and user authorization context.",
      output: "A permission-aware query is sent to retrieval."
    }),
    reuseNode("retrieval", {
      id: "retrieval",
      title: "RETRIEVE",
      stage: "RAG · Real-time retrieval",
      what: "Find relevant passages in the vector database for the current question.",
      why: "Only relevant, authorized client evidence should be added to the model context.",
      methods: "Vector and keyword search, access filters and ranking.",
      output: "Relevant permitted evidence is assembled into context."
    }),
    reuseNode("context", {
      title: "CONTEXT",
      stage: "RAG · Real-time inference",
      what: "Combine the user's question with the selected source passages.",
      why: "The custom LLM needs concise evidence that fits its context window.",
      methods: "Context selection, token budgeting and source references.",
      output: "A grounded prompt is sent to the deployed custom model."
    }),
    reuseNode("llm", {
      title: "CUSTOM LLM",
      stage: "RAG · Real-time inference",
      what: "Use the deployed custom foundation model to answer with the retrieved context.",
      why: "The custom model provides language capability; RAG supplies current client facts at inference time.",
      methods: "Inference with the authenticated question and retrieved evidence.",
      output: "A candidate answer proceeds to grounding and citation checks."
    }),
    reuseNode("verify", {
      id: "response",
      title: "GROUNDED RESPONSE",
      stage: "RAG · Grounding and response",
      what: "Check the answer against retrieved evidence and return it with citations where applicable.",
      why: "Grounding helps distinguish supported client facts from unsupported claims.",
      methods: "Source attribution, citation checks and an insufficient-evidence fallback.",
      output: "A grounded response is delivered to the user and monitored in production."
    })
  ];

  var sequence = nodes.map(function (node) { return node.id; });
  var nodeById = Object.create(null);
  nodes.forEach(function (node) { nodeById[node.id] = node; });
  var selectedIndex = 0;
  var walkthroughViewIndex = -1;
  var walkthroughTurnTimer = 0;
  var autoplayTimer = 0;
  var walkthroughTurnInProgress = false;
  var pendingWalkthrough = null;
  var walkthroughKeyboardFocus = false;
  var walkthroughInView = !("IntersectionObserver" in window);
  var walkthrough = document.querySelector(".architecture-walkthrough");
  var walkthroughScreen = document.querySelector(".architecture-walkthrough-screen");
  var renderedMobile = null;
  var svg = null;
  var nodeElements = Object.create(null);
  var edgeElements = [];
  var resizeTimer = 0;
  var scrollIdleTimer = 0;
  var flowVisible = false;
  var mountInView = false;
  var isScrolling = false;
  var flowStates = [];
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var svgTitle = "SINOKAI custom foundation model and client-database RAG architecture";

  function createSvgElement(tagName, attributes) {
    var element = document.createElementNS(svgNamespace, tagName);
    Object.keys(attributes || {}).forEach(function (key) {
      element.setAttribute(key, attributes[key]);
    });
    return element;
  }

  function appendText(parent, className, x, y, value) {
    var text = createSvgElement("text", { "class": className, x: x, y: y });
    text.textContent = value;
    parent.appendChild(text);
    return text;
  }

  function positionOf(node) {
    var position = node[renderedMobile ? "mobile" : "desktop"];
    return {
      x: renderedMobile ? 30 : position.x,
      y: position.y,
      w: renderedMobile ? 340 : position.w,
      h: position.h
    };
  }

  function centerX(node) {
    var position = positionOf(node);
    return position.x + position.w / 2;
  }

  function pointFor(id) {
    var positions = renderedMobile ? {
      requirements: [45, 80], engineer: [150, 80], pretraining: [330, 80],
      adapt: [350, 210], evaluation: [250, 210], deployment: [150, 210],
      operations: [50, 210], data: [110, 135], model: [150, 135], compute: [190, 135],
      ragData: [35, 295], ragProcess: [130, 295], ragIndex: [230, 295],
      vectorDb: [365, 295], query: [35, 385], retrieval: [110, 385],
      context: [195, 385], llm: [280, 385], response: [360, 385]
    } : {
      requirements: [35, 85], engineer: [120, 85], pretraining: [220, 85],
      adapt: [300, 85], evaluation: [380, 85], deployment: [470, 85],
      operations: [565, 85], data: [65, 150], model: [120, 150], compute: [175, 150],
      ragData: [50, 280], ragProcess: [185, 280], ragIndex: [320, 280],
      vectorDb: [500, 280], query: [45, 380], retrieval: [180, 380],
      context: [310, 380], llm: [440, 380], response: [565, 380]
    };
    var point = positions[id];
    return { x: point[0], y: point[1] };
  }

  function addVisualLine(fromId, toId, lane, delay, path, options) {
    return addEdge(path, {
      from: fromId,
      to: toId,
      lane: lane,
      feedback: options && options.feedback
    }, delay, null, options);
  }

  function addStepNode(node, delay) {
    var point = pointFor(node.id);
    var group = createSvgElement("g", {
      "class": "architecture-node",
      "data-node-id": node.id,
      "data-kind": node.kind,
      role: "button",
      tabindex: "0",
      "aria-label": node.title + ". " + node.what
    });
    group.style.setProperty("--reveal-delay", delay + "ms");
    group.appendChild(createSvgElement("circle", {
      "class": "node-dot",
      cx: point.x,
      cy: point.y,
      r: node.id === "future" ? "7" : renderedMobile ? "7.5" : "8"
    }));
    group.addEventListener("click", function () { selectNode(node.id); });
    group.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectNode(node.id);
      }
    });
    svg.appendChild(group);
    nodeElements[node.id] = group;
  }

  function addEdge(pathData, edge, delay, label, options) {
    options = options || {};
    var className = "architecture-edge lane-" + edge.lane;
    if (edge.optional) className += " is-optional";
    if (edge.feedback) className += " is-feedback";
    if (options.flowTrack) className += " architecture-flow-track";
    var path = createSvgElement("path", {
      id: "architecture-edge-" + edgeElements.length,
      "class": className,
      d: pathData,
      pathLength: "1",
      "data-from": edge.from,
      "data-to": edge.to,
      "aria-hidden": "true"
    });
    if (options.marker !== false) path.setAttribute("marker-end", "url(#architectureArrow)");
    path.style.setProperty("--reveal-delay", delay + "ms");
    svg.appendChild(path);
    var entry = { edge: edge, element: path };
    edgeElements.push(entry);
    if (label) {
      var text = appendText(svg, "architecture-edge-label", label.x, label.y, label.text);
      if (label.rotate) text.setAttribute("transform", "rotate(" + label.rotate + " " + label.x + " " + label.y + ")");
      text.setAttribute("aria-hidden", "true");
    }
    return entry;
  }

  function horizontalPath(source, target, reverse) {
    var start = positionOf(source);
    var end = positionOf(target);
    var y1 = start.y + start.h / 2;
    var y2 = end.y + end.h / 2;
    if (renderedMobile) return "M" + centerX(source) + " " + (start.y + start.h) + " L" + centerX(target) + " " + end.y;
    if (reverse) return "M" + start.x + " " + y1 + " L" + (end.x + end.w) + " " + y2;
    return "M" + (start.x + start.w) + " " + y1 + " L" + end.x + " " + y2;
  }

  function addHorizontal(source, target, lane, delay, reverse, flowTrack) {
    return addEdge(horizontalPath(source, target, reverse), {
      from: source.id, to: target.id, lane: lane
    }, delay, null, { flowTrack: flowTrack });
  }

  function addVertical(source, target, lane, delay, flowTrack) {
    var start = positionOf(source);
    var end = positionOf(target);
    var path;
    if (renderedMobile) {
      path = "M" + centerX(source) + " " + (start.y + start.h) + " L" + centerX(target) + " " + end.y;
    } else {
      var x1 = centerX(source);
      var x2 = centerX(target);
      var y1 = start.y + start.h;
      var y2 = end.y;
      var mid = (y1 + y2) / 2;
      path = "M" + x1 + " " + y1 + " C" + x1 + " " + mid + " " + x2 + " " + mid + " " + x2 + " " + y2;
    }
    return addEdge(path, { from: source.id, to: target.id, lane: lane }, delay, null, { flowTrack: flowTrack });
  }

  function addPreparationBranches() {
    var source = nodeById.specification;
    var target = nodeById.pretraining;
    var branches = [nodeById.data, nodeById.architecture, nodeById.compute];
    if (!renderedMobile) {
      var sourcePosition = positionOf(source);
      var targetPosition = positionOf(target);
      var junctionY = 116;
      var mergeY = 214;
      var sourceCenter = centerX(source);
      branches.forEach(function (branch, index) {
        var position = positionOf(branch);
        var branchCenter = position.x + position.w / 2;
        var incoming = "M" + sourceCenter + " " + (sourcePosition.y + sourcePosition.h) +
          " L" + sourceCenter + " " + junctionY + " L" + branchCenter + " " + junctionY +
          " L" + branchCenter + " " + position.y;
        addEdge(incoming, {
          from: source.id, to: branch.id, lane: ["data", "model", "compute"][index]
        }, 170 + index * 35);
        var targetAnchor = targetPosition.x + targetPosition.w * ((index + 1) / 4);
        var outgoing = "M" + branchCenter + " " + (position.y + position.h) +
          " C" + branchCenter + " " + mergeY + " " + targetAnchor + " " + mergeY +
          " " + targetAnchor + " " + targetPosition.y;
        addEdge(outgoing, {
          from: branch.id, to: target.id, lane: ["data", "model", "compute"][index]
        }, 310 + index * 40);
      });
      return;
    }

    var sourcePositionMobile = positionOf(source);
    var first = positionOf(branches[0]);
    var last = positionOf(branches[branches.length - 1]);
    var firstMid = first.y + first.h / 2;
    var lastMid = last.y + last.h / 2;
    var railLeft = 15;
    var railRight = 385;
    var entryY = sourcePositionMobile.y + sourcePositionMobile.h + 18;
    addEdge("M200 " + (sourcePositionMobile.y + sourcePositionMobile.h) + " L200 " + entryY +
      " L" + railLeft + " " + entryY + " L" + railLeft + " " + firstMid, {
      from: source.id, to: branches[0].id, lane: "model"
    }, 170);
    branches.forEach(function (branch, index) {
      var position = positionOf(branch);
      var mid = position.y + position.h / 2;
      addEdge("M" + railLeft + " " + mid + " L" + position.x + " " + mid, {
        from: source.id, to: branch.id, lane: ["data", "model", "compute"][index]
      }, 210 + index * 35);
      addEdge("M" + (position.x + position.w) + " " + mid + " L" + railRight + " " + mid, {
        from: branch.id, to: target.id, lane: ["data", "model", "compute"][index]
      }, 280 + index * 35);
    });
    var mergeY = lastMid + 24;
    addEdge("M" + railRight + " " + firstMid + " L" + railRight + " " + mergeY +
      " L200 " + mergeY + " L200 " + positionOf(target).y, {
      from: branches[branches.length - 1].id, to: target.id, lane: "training"
    }, 420);
  }

  function addCard(node, delay) {
    var position = positionOf(node);
    var group = createSvgElement("g", {
      "class": "architecture-node",
      "data-node-id": node.id,
      "data-kind": node.kind,
      role: "button",
      tabindex: "0",
      "aria-label": node.title + ". " + node.what
    });
    group.style.setProperty("--reveal-delay", delay + "ms");
    group.appendChild(createSvgElement("rect", {
      "class": "node-card",
      x: position.x,
      y: position.y,
      width: position.w,
      height: position.h,
      rx: renderedMobile ? "12" : "9"
    }));
    var left = position.x + (renderedMobile ? 14 : 9);
    var title = appendText(group, "node-title", left, position.y + (renderedMobile ? 22 : 16), node.visualTitle || node.title);
    title.setAttribute("font-size", renderedMobile ? "12" : "11.5");
    var lineSpacing = renderedMobile ? 15 : 12;
    var firstLineY = position.y + (renderedMobile ? 42 : 29);
    node.display.forEach(function (line, index) {
      appendText(group, "node-copy", left, firstLineY + index * lineSpacing, line);
    });
    if (node.kind === "future") {
      group.setAttribute("aria-label", "Future roadmap, not current scope. " + node.what);
    }
    group.addEventListener("click", function () { selectNode(node.id); });
    group.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectNode(node.id);
      }
    });
    svg.appendChild(group);
    nodeElements[node.id] = group;
  }

  function addNodeStageLabel(text, x, y) {
    appendText(svg, "architecture-group-label", x, y, text);
  }

  function drawRagEdges() {
    var database = nodeById.database;
    var prep = nodeById.preprocessing;
    var index = nodeById.index;
    var question = nodeById.question;
    var retrieval = nodeById.retrieval;
    var context = nodeById.context;
    var llm = nodeById.llm;
    var verify = nodeById.verify;
    var answer = nodeById.answer;
    var monitoring = nodeById.monitoring;
    var service = nodeById.service;

    addHorizontal(database, prep, "data", 0, false, true);
    addHorizontal(prep, index, "data", 70, false, true);
    addHorizontal(question, retrieval, "retrieval", 0, false, true);
    addHorizontal(retrieval, context, "retrieval", 60, false, true);

    if (!renderedMobile) {
      var indexPosition = positionOf(index);
      var retrievalPosition = positionOf(retrieval);
      addEdge("M" + centerX(index) + " " + (indexPosition.y + indexPosition.h) +
        " C" + centerX(index) + " " + (indexPosition.y + indexPosition.h + 20) +
        " " + centerX(retrieval) + " " + (retrievalPosition.y - 20) +
        " " + centerX(retrieval) + " " + retrievalPosition.y, {
        from: index.id, to: retrieval.id, lane: "retrieval"
      }, 100, null, { flowTrack: true });
    } else {
      var indexMobile = positionOf(index);
      var retrievalMobile = positionOf(retrieval);
      addEdge("M370 " + (indexMobile.y + indexMobile.h / 2) +
        " L385 " + (indexMobile.y + indexMobile.h / 2) +
        " L385 " + (retrievalMobile.y + retrievalMobile.h / 2) +
        " L370 " + (retrievalMobile.y + retrievalMobile.h / 2), {
        from: index.id, to: retrieval.id, lane: "retrieval"
      }, 100, null, { flowTrack: true });
    }

    addVertical(context, llm, "training", 120, true);
    addHorizontal(llm, verify, "training", 0, true, true);
    addHorizontal(verify, answer, "evaluation", 60, true, true);
    addVertical(answer, monitoring, "deployment", 120, true);
    addHorizontal(monitoring, service, "deployment", 40, false, true);

    var dbPosition = positionOf(database);
    var monitoringPosition = positionOf(monitoring);
    if (renderedMobile) {
      addEdge("M30 " + (monitoringPosition.y + monitoringPosition.h / 2) +
        " L6 " + (monitoringPosition.y + monitoringPosition.h / 2) +
        " L6 " + (dbPosition.y + dbPosition.h / 2) +
        " L30 " + (dbPosition.y + dbPosition.h / 2), {
        from: monitoring.id, to: database.id, lane: "data", feedback: true
      }, 500);
    } else {
      addEdge("M20 " + (monitoringPosition.y + monitoringPosition.h / 2) +
        " L8 " + (monitoringPosition.y + monitoringPosition.h / 2) +
        " L8 " + (dbPosition.y + dbPosition.h / 2) +
        " L20 " + (dbPosition.y + dbPosition.h / 2), {
        from: monitoring.id, to: database.id, lane: "data", feedback: true
      }, 500);
    }
  }

  function drawEvaluationEdges() {
    var pretraining = positionOf(nodeById.pretraining);
    var evaluation = positionOf(nodeById.evaluation);
    var decision = positionOf(nodeById.decision);
    var llm = positionOf(nodeById.llm);
    var data = positionOf(nodeById.data);
    var training = positionOf(nodeById.pretraining);

    addVertical(nodeById.pretraining, nodeById.evaluation, "evaluation", 0, true);
    addHorizontal(nodeById.evaluation, nodeById.decision, "evaluation", 60, false, true);

    if (renderedMobile) {
      addEdge("M370 " + (decision.y + decision.h / 2) +
        " L394 " + (decision.y + decision.h / 2) +
        " L394 " + (llm.y - 18) +
        " L200 " + (llm.y - 18) + " L200 " + llm.y, {
        from: "decision", to: "llm", lane: "training"
      }, 180, null, { flowTrack: true });

      addEdge("M30 " + (decision.y + decision.h / 2) +
        " L6 " + (decision.y + decision.h / 2) +
        " L6 " + (data.y + data.h / 2) + " L30 " + (data.y + data.h / 2), {
        from: "decision", to: "data", lane: "evaluation", feedback: true
      }, 620);
      addEdge("M30 " + (decision.y + decision.h / 2) +
        " L12 " + (decision.y + decision.h / 2) +
        " L12 " + (training.y + training.h / 2) + " L30 " + (training.y + training.h / 2), {
        from: "decision", to: "pretraining", lane: "evaluation", feedback: true
      }, 660);
      return;
    }

    addEdge("M" + (decision.x + decision.w) + " " + (decision.y + decision.h / 2) +
      " L612 " + (decision.y + decision.h / 2) + " L612 " + (llm.y - 14) +
      " L" + (llm.x + llm.w / 2) + " " + (llm.y - 14) + " L" + (llm.x + llm.w / 2) + " " + llm.y, {
      from: "decision", to: "llm", lane: "training"
    }, 180, { x: 545, y: llm.y - 20, text: "YES · CUSTOM MODEL READY" }, { flowTrack: true });

    addEdge("M" + decision.x + " " + (decision.y + decision.h / 2) +
      " L8 " + (decision.y + decision.h / 2) +
      " L8 " + (data.y + data.h / 2) + " L" + data.x + " " + (data.y + data.h / 2), {
      from: "decision", to: "data", lane: "evaluation", feedback: true
    }, 620);
    addEdge("M" + decision.x + " " + (decision.y + decision.h / 2) +
      " L14 " + (decision.y + decision.h / 2) +
      " L14 " + (training.y + training.h / 2) + " L" + training.x + " " + (training.y + training.h / 2), {
      from: "decision", to: "pretraining", lane: "evaluation", feedback: true
    }, 660);
  }

  function drawTrainingLoop() {
    var position = positionOf(nodeById.pretraining);
    var path = renderedMobile
      ? "M370 " + (position.y + 28) + " C397 " + (position.y + 28) + " 397 " + (position.y + position.h - 24) + " 370 " + (position.y + position.h - 24)
      : "M480 " + (position.y + 20) + " C520 " + (position.y + 20) + " 520 " + (position.y + position.h - 18) + " 480 " + (position.y + position.h - 18);
    addEdge(path, { from: "pretraining", to: "pretraining", lane: "training" }, 480, {
      x: renderedMobile ? 352 : 510,
      y: position.y + position.h / 2 + 3,
      text: "ITERATE"
    });
  }

  function createDefinitions() {
    var defs = createSvgElement("defs");
    var shadow = createSvgElement("filter", { id: "architectureShadow", x: "-20%", y: "-25%", width: "140%", height: "160%" });
    shadow.appendChild(createSvgElement("feDropShadow", { dx: "0", dy: "2", stdDeviation: "2", "flood-color": "#4b5864", "flood-opacity": ".10" }));
    defs.appendChild(shadow);
    var activeShadow = createSvgElement("filter", { id: "architectureActiveShadow", x: "-25%", y: "-30%", width: "150%", height: "170%" });
    activeShadow.appendChild(createSvgElement("feDropShadow", { dx: "0", dy: "3", stdDeviation: "4", "flood-color": "#5835cf", "flood-opacity": ".32" }));
    defs.appendChild(activeShadow);
    var particleGlow = createSvgElement("filter", { id: "architectureParticleGlow", x: "-200%", y: "-200%", width: "500%", height: "500%" });
    particleGlow.appendChild(createSvgElement("feDropShadow", { dx: "0", dy: "0", stdDeviation: "4", "flood-color": "#7553f5", "flood-opacity": ".9" }));
    defs.appendChild(particleGlow);
    var arrow = createSvgElement("marker", { id: "architectureArrow", markerWidth: "8", markerHeight: "8", refX: "7", refY: "4", orient: "auto", markerUnits: "strokeWidth" });
    arrow.appendChild(createSvgElement("path", { d: "M0 0 L8 4 L0 8 Z", fill: "#7553f5" }));
    defs.appendChild(arrow);
    return defs;
  }

  function addStageLabels() {
    if (renderedMobile) {
      [
        ["DEFINE", 45], ["ENGINEER", 150], ["PRE-TRAIN", 330]
      ].forEach(function (label) { addNodeStageLabel(label[0], label[1], 51); });
      [
        ["ADAPT", 350], ["VALIDATE", 250], ["DEPLOY", 150], ["OPERATE", 50]
      ].forEach(function (label) { addNodeStageLabel(label[0], label[1], 177); });
      addNodeStageLabel("OFFLINE INDEXING", 200, 265);
      addNodeStageLabel("REAL-TIME RAG", 200, 355);
      return;
    }
    [
      ["DEFINE", 35], ["ENGINEER", 120], ["PRE-TRAIN", 220],
      ["ADAPT", 300], ["VALIDATE", 380], ["DEPLOY", 470], ["OPERATE", 565]
    ].forEach(function (label) { addNodeStageLabel(label[0], label[1], 51); });
    addNodeStageLabel("OFFLINE INDEXING", 275, 250);
    addNodeStageLabel("REAL-TIME RAG", 310, 350);
  }

  function buildSvg() {
    var width = renderedMobile ? 400 : 620;
    var height = 500;
    svg = createSvgElement("svg", {
      "class": "architecture-svg",
      viewBox: "0 0 " + width + " " + height,
      role: "group",
      "aria-label": svgTitle,
      preserveAspectRatio: "xMidYMin meet"
    });
    var title = createSvgElement("title");
    title.textContent = svgTitle;
    svg.appendChild(title);
    var description = createSvgElement("desc");
    description.textContent = "The client-specific foundation model is trained from initialized weights and evaluated. An authorized client database is separately parsed, chunked, embedded, and indexed. At runtime, user questions retrieve permission-checked evidence that is supplied to the custom model for grounded, cited answers.";
    svg.appendChild(description);
    svg.appendChild(createDefinitions());
    addStageLabels();

    var req = pointFor("requirements");
    var assessment = pointFor("assessment");
    var specification = pointFor("specification");
    var data = pointFor("data");
    var architecture = pointFor("architecture");
    var compute = pointFor("compute");
    var pretraining = pointFor("pretraining");
    var evaluation = pointFor("evaluation");
    var decision = pointFor("decision");
    var database = pointFor("database");
    var preprocessing = pointFor("preprocessing");
    var index = pointFor("index");
    var question = pointFor("question");
    var retrieval = pointFor("retrieval");
    var context = pointFor("context");
    var llm = pointFor("llm");
    var verify = pointFor("verify");
    var answer = pointFor("answer");
    var monitoring = pointFor("monitoring");
    var service = pointFor("service");
    var future = pointFor("future");
    var junctionX = renderedMobile ? 130 : 198;
    var inputRailY = renderedMobile ? 190 : 184;
    var mergeRailY = renderedMobile ? 207 : 205;

    addVisualLine("requirements", "assessment", "design", 0,
      "M" + req.x + " " + req.y + " L" + assessment.x + " " + assessment.y, { marker: false, flowTrack: true });
    addVisualLine("assessment", "specification", "model", 50,
      "M" + assessment.x + " " + assessment.y + " L" + specification.x + " " + specification.y, { marker: false, flowTrack: true });

    [
      { node: "data", point: data, lane: "data" },
      { node: "architecture", point: architecture, lane: "model" },
      { node: "compute", point: compute, lane: "compute" }
    ].forEach(function (branch, branchIndex) {
      var incoming = "M" + specification.x + " " + specification.y +
        " L" + junctionX + " " + specification.y +
        " L" + junctionX + " " + inputRailY +
        " L" + branch.point.x + " " + inputRailY +
        " L" + branch.point.x + " " + branch.point.y;
      addVisualLine("specification", branch.node, branch.lane, 100 + branchIndex * 35, incoming, {
        marker: false,
        flowTrack: true
      });
    });

    [
      { node: "data", point: data, lane: "data" },
      { node: "architecture", point: architecture, lane: "model" },
      { node: "compute", point: compute, lane: "compute" }
    ].forEach(function (branch, branchIndex) {
      var outgoing = "M" + branch.point.x + " " + branch.point.y +
        " L" + branch.point.x + " " + mergeRailY +
        " L" + pretraining.x + " " + mergeRailY +
        " L" + pretraining.x + " " + pretraining.y;
      addVisualLine(branch.node, "pretraining", branch.lane, 210 + branchIndex * 35, outgoing, {
        marker: false,
        flowTrack: true
      });
    });

    addVisualLine("pretraining", "evaluation", "training", 320,
      "M" + pretraining.x + " " + pretraining.y + " L" + evaluation.x + " " + evaluation.y, {
        marker: false,
        flowTrack: true
      });
    addVisualLine("evaluation", "decision", "evaluation", 370,
      "M" + evaluation.x + " " + evaluation.y + " L" + decision.x + " " + decision.y, {
        marker: true,
        flowTrack: true
      });

    var loopRailY = renderedMobile ? 218 : 235;
    var feedbackPath = "M" + decision.x + " " + decision.y +
      " C" + (decision.x + 20) + " " + (decision.y + 35) + " " + (decision.x + 18) + " " + loopRailY + " " + (decision.x - 12) + " " + loopRailY +
      " L" + (data.x + 34) + " " + loopRailY +
      " C" + (data.x + 8) + " " + loopRailY + " " + data.x + " " + (loopRailY - 16) + " " + data.x + " " + data.y;
    addVisualLine("decision", "data", "evaluation", 440, feedbackPath, {
      marker: true,
      feedback: true
    });
    appendText(svg, "architecture-route-label", renderedMobile ? 278 : 458, renderedMobile ? 231 : 230, "ITERATE");

    var transitionX = renderedMobile ? 390 : 610;
    var readyPath = "M" + decision.x + " " + decision.y +
      " C" + transitionX + " " + (decision.y + 18) + " " + transitionX + " " + (database.y - 18) +
      " " + database.x + " " + database.y;
    addVisualLine("decision", "database", "deployment", 470, readyPath, {
      marker: true,
      flowTrack: true
    });

    [
      ["database", database, "preprocessing", preprocessing, "data"],
      ["preprocessing", preprocessing, "index", index, "data"],
      ["index", index, "retrieval", retrieval, "retrieval"],
      ["retrieval", retrieval, "context", context, "retrieval"],
      ["context", context, "llm", llm, "training"],
      ["llm", llm, "verify", verify, "evaluation"],
      ["verify", verify, "answer", answer, "evaluation"],
      ["answer", answer, "monitoring", monitoring, "deployment"],
      ["monitoring", monitoring, "service", service, "deployment"]
    ].forEach(function (edge, edgeIndex, edges) {
      var path = "M" + edge[1].x + " " + edge[1].y + " L" + edge[3].x + " " + edge[3].y;
      addVisualLine(edge[0], edge[2], edge[4], 520 + edgeIndex * 35, path, {
        marker: edgeIndex === edges.length - 1,
        flowTrack: true
      });
    });

    var queryPath = "M" + question.x + " " + question.y +
      " C" + question.x + " " + (question.y - 45) + " " + retrieval.x + " " + (retrieval.y + 55) +
      " " + retrieval.x + " " + retrieval.y;
    addVisualLine("question", "retrieval", "retrieval", 580, queryPath, {
      marker: true,
      flowTrack: true
    });

    nodes.forEach(function (node, index) { addStepNode(node, 40 + index * 14); });
    var queryLabel = appendText(svg, "architecture-route-label", question.x, question.y + 27, "USER QUERY");
    queryLabel.setAttribute("text-anchor", "middle");
    var futureLabel = appendText(svg, "architecture-route-label", future.x, future.y + 22, "FUTURE");
    futureLabel.setAttribute("text-anchor", "middle");
    var caption = appendText(svg, "architecture-caption", renderedMobile ? 200 : 310, 480,
      "FROM-SCRATCH LLM · CLIENT-DATA RAG");
    caption.setAttribute("text-anchor", "middle");

    flowStates = [
      {
        pairs: [
          ["requirements", "assessment"], ["assessment", "specification"],
          ["specification", "data"], ["data", "pretraining"],
          ["pretraining", "evaluation"], ["evaluation", "decision"],
          ["decision", "database"], ["database", "preprocessing"],
          ["preprocessing", "index"], ["index", "retrieval"],
          ["retrieval", "context"], ["context", "llm"],
          ["llm", "verify"], ["verify", "answer"],
          ["answer", "monitoring"], ["monitoring", "service"]
        ],
        particle: createSvgElement("circle", { "class": "architecture-flow-particle", r: "4.5", cx: "0", cy: "0", "aria-hidden": "true" }),
        index: 0, frame: 0, timer: 0, nodeId: null
      },
      {
        pairs: [
          ["specification", "architecture"], ["architecture", "pretraining"],
          ["specification", "compute"], ["compute", "pretraining"],
          ["question", "retrieval"], ["decision", "data"]
        ],
        particle: createSvgElement("circle", { "class": "architecture-flow-particle is-secondary", r: "4", cx: "0", cy: "0", "aria-hidden": "true" }),
        index: 0, frame: 0, timer: 0, nodeId: null
      }
    ];
    flowStates.forEach(function (state) { svg.appendChild(state.particle); });
    mount.replaceChildren(svg);
    mount.classList.add("is-visible");
    updateSelection(sequence[selectedIndex]);
    prepareParticles();
  }

  function buildCompactSvg() {
    var width = renderedMobile ? 400 : 620;
    var height = 470;
    svg = createSvgElement("svg", {
      "class": "architecture-svg",
      viewBox: "0 0 " + width + " " + height,
      role: "group",
      "aria-label": svgTitle,
      preserveAspectRatio: "xMidYMin meet"
    });
    var title = createSvgElement("title");
    title.textContent = svgTitle;
    svg.appendChild(title);
    var description = createSvgElement("desc");
    description.textContent = "Seven custom-model development stages with parallel data, model and compute engineering, followed by a separate offline client-data indexing and real-time retrieval pipeline.";
    svg.appendChild(description);
    svg.appendChild(createDefinitions());
    addStageLabels();

    function point(id) { return pointFor(id); }
    function line(from, to, lane, delay, path, options) {
      return addVisualLine(from, to, lane, delay, path, options || { marker: false, flowTrack: true });
    }
    function straight(from, to, lane, delay, marker) {
      var start = point(from);
      var end = point(to);
      return line(from, to, lane, delay, "M" + start.x + " " + start.y + " L" + end.x + " " + end.y, {
        marker: marker,
        flowTrack: true
      });
    }
    function label(text, x, y, className) {
      var element = appendText(svg, className || "architecture-route-label", x, y, text);
      element.setAttribute("text-anchor", "middle");
      return element;
    }

    var define = point("requirements");
    var engineer = point("engineer");
    var data = point("data");
    var model = point("model");
    var compute = point("compute");
    var pretrain = point("pretraining");
    var adapt = point("adapt");
    var validate = point("evaluation");
    var deploy = point("deployment");
    var operate = point("operations");
    var dataSource = point("ragData");
    var process = point("ragProcess");
    var embedIndex = point("ragIndex");
    var vectorDb = point("vectorDb");
    var query = point("query");
    var retrieve = point("retrieval");
    var context = point("context");
    var llm = point("llm");
    var response = point("response");

    straight("requirements", "engineer", "design", 0, true);
    [
      { id: "data", point: data, lane: "data" },
      { id: "model", point: model, lane: "model" },
      { id: "compute", point: compute, lane: "compute" }
    ].forEach(function (branch, index) {
      var inbound = "M" + engineer.x + " " + engineer.y +
        " C" + engineer.x + " " + (engineer.y + 20) + " " + branch.point.x + " " + (branch.point.y - 20) +
        " " + branch.point.x + " " + branch.point.y;
      line("engineer", branch.id, branch.lane, 70 + index * 35, inbound, {
        marker: false,
        flowTrack: true
      });
      var outbound = "M" + branch.point.x + " " + branch.point.y +
        " C" + branch.point.x + " " + (branch.point.y + 48) + " " + pretrain.x + " " + (pretrain.y + 48) +
        " " + pretrain.x + " " + pretrain.y;
      line(branch.id, "pretraining", branch.lane, 180 + index * 35, outbound, {
        marker: index === 2,
        flowTrack: true
      });
    });

    straight("pretraining", "adapt", "training", 290, true);
    straight("adapt", "evaluation", "model", 340, true);
    straight("evaluation", "deployment", "evaluation", 390, true);
    straight("deployment", "operations", "deployment", 440, true);

    var refineRail = renderedMobile ? 210 : 205;
    var refinePath = "M" + validate.x + " " + validate.y +
      " C" + validate.x + " " + refineRail + " " + engineer.x + " " + refineRail +
      " " + engineer.x + " " + engineer.y;
    line("evaluation", "engineer", "evaluation", 470, refinePath, {
      marker: true,
      feedback: true
    });
    label("REFINE", renderedMobile ? 230 : 250, refineRail + 15);

    label("IF NEEDED", adapt.x, adapt.y + 27);
    label("CLOUD · ON-PREM · API", deploy.x, deploy.y + 27);

    straight("ragData", "ragProcess", "data", 520, true);
    straight("ragProcess", "ragIndex", "data", 555, true);
    straight("ragIndex", "vectorDb", "data", 590, true);
    straight("query", "retrieval", "retrieval", 625, true);
    straight("retrieval", "context", "retrieval", 660, true);
    straight("context", "llm", "training", 695, true);
    straight("llm", "response", "evaluation", 730, true);

    var indexToRetrieval = "M" + vectorDb.x + " " + vectorDb.y +
      " C" + vectorDb.x + " " + (vectorDb.y + 55) + " " + retrieve.x + " " + (retrieve.y - 55) +
      " " + retrieve.x + " " + retrieve.y;
    line("vectorDb", "retrieval", "retrieval", 760, indexToRetrieval, {
      marker: true,
      flowTrack: true
    });

    var deployToLlm = "M" + deploy.x + " " + deploy.y +
      " C" + (renderedMobile ? 398 : 610) + " " + (deploy.y + 20) +
      " " + (renderedMobile ? 398 : 610) + " " + (llm.y - 20) + " " +
      llm.x + " " + llm.y;
    line("deployment", "llm", "training", 790, deployToLlm, {
      marker: true,
      flowTrack: true
    });

    var monitorPath = "M" + response.x + " " + response.y +
      " C" + (renderedMobile ? 398 : 610) + " " + (response.y + 20) +
      " " + (renderedMobile ? 398 : 610) + " " + (operate.y - 20) + " " +
      operate.x + " " + operate.y;
    line("response", "operations", "deployment", 820, monitorPath, {
      marker: true,
      feedback: true
    });

    nodes.forEach(function (node, index) { addStepNode(node, 40 + index * 18); });

    [
      ["DATA", data], ["MODEL", model], ["COMPUTE", compute],
      ["CLIENT DATA", dataSource], ["PROCESS · CHUNK", process],
      ["EMBED · INDEX", embedIndex], ["VECTOR DB", vectorDb],
      ["USER QUERY", query], ["RETRIEVE", retrieve], ["CONTEXT", context],
      ["CUSTOM LLM", llm], ["GROUND · CITE", response]
    ].forEach(function (item) {
      var nodePoint = item[1];
      var labelY = nodePoint.y + (nodePoint.y < 300 ? 24 : 25);
      label(item[0], nodePoint.x, labelY);
    });

    var footer = label("FROM-SCRATCH MODEL · RAG USES CLIENT DATA AT INFERENCE", renderedMobile ? 200 : 310, 450, "architecture-caption");
    footer.setAttribute("text-anchor", "middle");

    flowStates = [
      {
        pairs: [
          ["requirements", "engineer"], ["engineer", "data"], ["data", "pretraining"],
          ["pretraining", "adapt"], ["adapt", "evaluation"], ["evaluation", "deployment"],
          ["deployment", "operations"], ["deployment", "llm"], ["llm", "response"],
          ["response", "operations"]
        ],
        particle: createSvgElement("circle", { "class": "architecture-flow-particle", r: "4.5", cx: "0", cy: "0", "aria-hidden": "true" }),
        index: 0, frame: 0, timer: 0, nodeId: null
      },
      {
        pairs: [
          ["engineer", "model"], ["model", "pretraining"], ["engineer", "compute"],
          ["compute", "pretraining"], ["ragData", "ragProcess"], ["ragProcess", "ragIndex"],
          ["ragIndex", "vectorDb"], ["query", "retrieval"], ["vectorDb", "retrieval"],
          ["retrieval", "context"], ["context", "llm"], ["evaluation", "engineer"]
        ],
        particle: createSvgElement("circle", { "class": "architecture-flow-particle is-secondary", r: "4", cx: "0", cy: "0", "aria-hidden": "true" }),
        index: 0, frame: 0, timer: 0, nodeId: null
      }
    ];
    flowStates.forEach(function (state) { svg.appendChild(state.particle); });
    mount.replaceChildren(svg);
    mount.classList.add("is-visible");
    updateSelection(sequence[selectedIndex]);
    prepareParticles();
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function clearAutoplayTimer() {
    window.clearTimeout(autoplayTimer);
    autoplayTimer = 0;
  }

  function scheduleAutoplay() {
    clearAutoplayTimer();
    if (prefersReducedMotion() || !walkthroughInView || walkthroughKeyboardFocus || document.hidden || walkthroughTurnInProgress) return;
    autoplayTimer = window.setTimeout(function () {
      autoplayTimer = 0;
      selectNode(sequence[(selectedIndex + 1) % sequence.length], "next");
    }, 2500);
  }

  function refreshWalkthroughFocus() {
    var active = document.activeElement;
    walkthroughKeyboardFocus = !!(
      walkthrough &&
      walkthrough.contains(active) &&
      active.matches(":focus-visible")
    );
  }

  function renderWalkthroughContent(node) {
    var index = sequence.indexOf(node.id);
    var punchyCards = {
      requirements: ["VISION", "Goals locked", "Discovery", "Build brief"],
      engineer: ["3 TRAINS", "Work in parallel", "Data + model + GPU", "Ready to train"],
      data: ["GOOD DATA", "Clean it. Own it.", "Corpus", "Trusted dataset"],
      model: ["CORE DESIGN", "Shape the model", "Transformer", "Custom brain"],
      compute: ["FULL POWER", "Gear up the GPUs", "Distributed", "Training engine"],
      pretraining: ["FROM ZERO", "Learn the corpus", "Next-token training", "Foundation ready"],
      adapt: ["OPTIONAL BOOST", "Tune if needed", "Domain + safety", "Sharper answers"],
      evaluation: ["QUALITY CHECK", "Stress the model", "Benchmarks", "Go / improve"],
      deployment: ["GO LIVE", "Choose your world", "Cloud / on-prem", "Live model"],
      operations: ["STAY SHARP", "Watch + refresh", "Monitoring", "Always improving"],
      ragData: ["YOUR KNOWLEDGE", "Bring the facts", "Approved sources", "Ready to index"],
      ragProcess: ["PROCESS", "Chunk every source", "Clean + tag", "Searchable pieces"],
      ragIndex: ["MAKE IT FINDABLE", "Turn text to vectors", "Embeddings", "Live index"],
      vectorDb: ["KNOWLEDGE BANK", "Store the evidence", "Vector DB", "Fast recall"],
      query: ["YOU ASK", "Identity + access", "Permission check", "Safe intent"],
      retrieval: ["FIND THE FACTS", "Search the sources", "Vector + keyword", "Best evidence"],
      context: ["ASSEMBLE", "Join question + facts", "Source context", "Grounded prompt"],
      llm: ["ANSWER MODE", "Think with evidence", "Custom LLM", "Candidate answer"],
      response: ["PROVE IT", "Check + cite", "Grounding", "Trusted reply"]
    };
    var punch = punchyCards[node.id] || [node.title, "Move to the next step", "Sinokai engine", "Continue"];
    var stage = document.getElementById("architectureStage");
    var title = document.getElementById("architectureTitle");
    var what = document.getElementById("architectureWhat");
    var why = document.getElementById("architectureWhy");
    var methods = document.getElementById("architectureMethods");
    var output = document.getElementById("architectureOutput");
    if (stage) stage.textContent = node.stage;
    if (title) title.textContent = node.title;
    if (what) what.textContent = punch[1];
    if (why) why.textContent = punch[0];
    if (methods) methods.textContent = punch[2];
    if (output) output.textContent = punch[3];
    var detailCards = document.querySelectorAll(".architecture-explain .architecture-detail");
    var cardTexts = [punch[1], punch[0], punch[2], punch[3]];
    detailCards.forEach(function (card, cardIndex) {
      var characterCount = cardTexts[cardIndex].length;
      var dynamicHeight = characterCount > 22 ? 260 : characterCount > 15 ? 250 : 240;
      card.style.minHeight = dynamicHeight + "px";
      card.style.transform = window.matchMedia("(max-width: 700px)").matches
        ? "none"
        : "translateY(" + ([0, 14, 4, 10][cardIndex]) + "px)";
    });
    var count = document.getElementById("architectureCount");
    if (count) count.textContent = String(index + 1).padStart(2, "0") + " / " + String(sequence.length).padStart(2, "0");
    var progress = document.getElementById("architectureProgress");
    if (progress) {
      progress.style.width = (((index + 1) / sequence.length) * 100) + "%";
      progress.parentElement.setAttribute("aria-valuemax", String(sequence.length));
      progress.parentElement.setAttribute("aria-valuenow", String(index + 1));
    }
    var previous = document.getElementById("architecturePrevious");
    var next = document.getElementById("architectureNext");
    if (previous) previous.disabled = index === 0;
    if (next) next.disabled = index === sequence.length - 1;
  }

  function updateWalkthrough(node, direction) {
    var index = sequence.indexOf(node.id);
    if (!walkthroughScreen) {
      scheduleAutoplay();
      return;
    }
    if (!direction || prefersReducedMotion()) {
      window.clearTimeout(walkthroughTurnTimer);
      walkthroughTurnTimer = 0;
      walkthroughTurnInProgress = false;
      pendingWalkthrough = null;
      walkthroughScreen.classList.remove("is-turning-out-next", "is-turning-out-previous", "is-turning-in-next", "is-turning-in-previous");
      renderWalkthroughContent(node);
      walkthroughViewIndex = index;
      scheduleAutoplay();
      return;
    }
    if (index === walkthroughViewIndex) {
      scheduleAutoplay();
      return;
    }
    if (walkthroughTurnInProgress) {
      pendingWalkthrough = { node: node, direction: direction };
      return;
    }

    walkthroughTurnInProgress = true;
    clearAutoplayTimer();
    walkthroughScreen.classList.remove("is-turning-out-next", "is-turning-out-previous", "is-turning-in-next", "is-turning-in-previous");
    walkthroughScreen.classList.add("is-turning-out-" + direction);
    walkthroughTurnTimer = window.setTimeout(function () {
      var nextView = pendingWalkthrough || { node: node, direction: direction };
      pendingWalkthrough = null;
      renderWalkthroughContent(nextView.node);
      walkthroughViewIndex = sequence.indexOf(nextView.node.id);
      walkthroughScreen.classList.remove("is-turning-out-next", "is-turning-out-previous");
      walkthroughScreen.classList.add("is-turning-in-" + nextView.direction);
      walkthroughTurnTimer = window.setTimeout(function () {
        walkthroughScreen.classList.remove("is-turning-in-next", "is-turning-in-previous");
        walkthroughTurnTimer = 0;
        walkthroughTurnInProgress = false;
        if (pendingWalkthrough) {
          var queuedView = pendingWalkthrough;
          pendingWalkthrough = null;
          updateWalkthrough(queuedView.node, queuedView.direction);
        } else {
          scheduleAutoplay();
        }
      }, 80);
      }, 50);
  }

  function updateSelection(id, direction) {
    var selected = nodeById[id];
    if (!selected) return;
    Object.keys(nodeElements).forEach(function (nodeId) {
      nodeElements[nodeId].classList.toggle("is-active", nodeId === id);
      nodeElements[nodeId].classList.remove("is-connected");
    });
    edgeElements.forEach(function (entry) {
      var connected = entry.edge.from === id || entry.edge.to === id;
      entry.element.classList.toggle("is-connected", connected);
      if (connected) {
        var otherId = entry.edge.from === id ? entry.edge.to : entry.edge.from;
        if (nodeElements[otherId]) nodeElements[otherId].classList.add("is-connected");
      }
    });
    updateWalkthrough(selected, direction);
  }

  function selectNode(id, direction) {
    var index = sequence.indexOf(id);
    if (index < 0 || index === selectedIndex) return;
    direction = direction || (index < selectedIndex ? "previous" : "next");
    selectedIndex = index;
    updateSelection(id, direction);
  }

  function stateEdges(state) {
    return state.pairs.map(function (pair) {
      return edgeElements.find(function (entry) {
        return entry.edge.from === pair[0] && entry.edge.to === pair[1];
      });
    }).filter(Boolean);
  }

  function prepareParticles() {
    flowStates.forEach(function (state) {
      var route = stateEdges(state);
      if (!route.length) return;
      var point = route[0].element.getPointAtLength(0);
      state.particle.setAttribute("cx", point.x);
      state.particle.setAttribute("cy", point.y);
    });
  }

  function animateState(state) {
    var route = stateEdges(state);
    if (!flowVisible || reduceMotion || !route.length || state.frame || state.timer) return;
    if (state.index >= route.length) state.index = 0;
    var entry = route[state.index];
    var path = entry.element;
    var length = path.getTotalLength();
    var startTime = 0;
    var duration = 590;
    path.classList.add("is-flowing");
    state.nodeId = entry.edge.to;
    if (nodeElements[state.nodeId]) nodeElements[state.nodeId].classList.add("is-pulsing");

    function frame(timestamp) {
      if (!flowVisible) {
        state.frame = 0;
        return;
      }
      if (!startTime) startTime = timestamp;
      var progress = Math.min(1, (timestamp - startTime) / duration);
      var point = path.getPointAtLength(length * progress);
      state.particle.setAttribute("cx", point.x);
      state.particle.setAttribute("cy", point.y);
      if (progress < 1) {
        state.frame = window.requestAnimationFrame(frame);
        return;
      }
      state.frame = 0;
      path.classList.remove("is-flowing");
      if (state.nodeId && nodeElements[state.nodeId]) nodeElements[state.nodeId].classList.remove("is-pulsing");
      state.particle.setAttribute("opacity", ".12");
      state.index += 1;
      state.timer = window.setTimeout(function () {
        state.timer = 0;
        if (state.index >= route.length) {
          state.index = 0;
          state.timer = window.setTimeout(function () {
            state.timer = 0;
            state.particle.setAttribute("opacity", "1");
            animateState(state);
          }, 500);
        } else {
          state.particle.setAttribute("opacity", "1");
          animateState(state);
        }
      }, 120);
    }
    state.frame = window.requestAnimationFrame(frame);
  }

  function startFlow() {
    flowVisible = true;
    if (isScrolling || document.hidden) return;
    if (!reduceMotion) flowStates.forEach(animateState);
  }

  function stopFlow() {
    flowVisible = false;
    flowStates.forEach(function (state) {
      if (state.frame) window.cancelAnimationFrame(state.frame);
      if (state.timer) window.clearTimeout(state.timer);
      state.frame = 0;
      state.timer = 0;
      if (state.nodeId && nodeElements[state.nodeId]) nodeElements[state.nodeId].classList.remove("is-pulsing");
      state.nodeId = null;
      state.particle.setAttribute("opacity", "1");
      stateEdges(state).forEach(function (entry) { entry.element.classList.remove("is-flowing"); });
    });
  }

  window.addEventListener("scroll", function () {
    if (!isScrolling) {
      isScrolling = true;
      document.documentElement.classList.add("is-scrolling");
      clearAutoplayTimer();
      stopFlow();
    }
    window.clearTimeout(scrollIdleTimer);
    scrollIdleTimer = window.setTimeout(function () {
      isScrolling = false;
      document.documentElement.classList.remove("is-scrolling");
      var bounds = mount.getBoundingClientRect();
      mountInView = bounds.bottom > 0 && bounds.top < window.innerHeight;
      if (mountInView && !document.hidden) startFlow();
      scheduleAutoplay();
    }, 50);
  }, { passive: true });

  function renderForViewport() {
    var wasVisible = flowVisible;
    var isMobile = window.matchMedia("(max-width: 860px)").matches;
    if (isMobile === renderedMobile && svg) return;
    stopFlow();
    renderedMobile = isMobile;
    nodeElements = Object.create(null);
    edgeElements = [];
    buildCompactSvg();
    if (wasVisible) startFlow();
  }

  var architecturePrevious = document.getElementById("architecturePrevious");
  var architectureNext = document.getElementById("architectureNext");
  if (architecturePrevious) architecturePrevious.addEventListener("click", function () {
    if (selectedIndex > 0) selectNode(sequence[selectedIndex - 1], "previous");
  });
  if (architectureNext) architectureNext.addEventListener("click", function () {
    if (selectedIndex < sequence.length - 1) selectNode(sequence[selectedIndex + 1], "next");
  });
  if (walkthrough) {
    walkthrough.addEventListener("focusin", function () {
      refreshWalkthroughFocus();
      if (walkthroughKeyboardFocus) clearAutoplayTimer();
    });
    walkthrough.addEventListener("focusout", function () {
      window.setTimeout(function () {
        refreshWalkthroughFocus();
        if (walkthroughKeyboardFocus) clearAutoplayTimer();
        else scheduleAutoplay();
      }, 0);
    });
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) clearAutoplayTimer();
    else scheduleAutoplay();
  });
  if ("IntersectionObserver" in window) {
    var walkthroughVisibilityObserver = new IntersectionObserver(function (entries) {
      walkthroughInView = entries.some(function (entry) { return entry.isIntersecting; });
      if (walkthrough) walkthrough.classList.toggle("is-visible", walkthroughInView);
      if (!walkthroughInView) clearAutoplayTimer();
      scheduleAutoplay();
    }, { threshold: 0.1 });
    if (walkthroughScreen) {
      walkthroughVisibilityObserver.observe(walkthroughScreen);
    }
  } else {
    if (walkthrough) walkthrough.classList.add("is-visible");
  }

  renderForViewport();
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(renderForViewport, 120);
  });

  if ("IntersectionObserver" in window) {
    mount.classList.remove("is-visible");
    var visibilityObserver = new IntersectionObserver(function (entries) {
      mountInView = entries.some(function (entry) { return entry.isIntersecting; });
      if (mountInView) {
        mount.classList.add("is-visible");
        startFlow();
      } else {
        stopFlow();
      }
    }, { threshold: 0.05 });
    visibilityObserver.observe(mount);
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") stopFlow();
      else {
        var bounds = mount.getBoundingClientRect();
        mountInView = bounds.bottom > 0 && bounds.top < window.innerHeight;
        if (mountInView) startFlow();
      }
    });
    window.addEventListener("pagehide", stopFlow, { once: true });
  } else {
    mountInView = true;
    mount.classList.add("is-visible");
    startFlow();
  }

  walkthroughViewIndex = 0;
  renderWalkthroughContent(nodeById[sequence[0]]);
  Object.keys(nodeElements).forEach(function (nodeId) {
    nodeElements[nodeId].classList.toggle("is-active", nodeId === sequence[0]);
  });
  scheduleAutoplay();
})();
