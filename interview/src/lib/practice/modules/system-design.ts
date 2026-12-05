import {
  PracticeQuestion,
  TRACK_SCORECARD_CRITERIA,
} from "@/lib/practice/questionTypes";

export const SYSTEM_DESIGN_QUESTIONS: PracticeQuestion[] = [
  {
    id: "netflix",
    title: "Design Netflix",
    track: "system-design",
    difficulty: "advanced",
    durationMin: 45,
    supportedModes: ["ai", "peer"],
    skills: ["CDN", "Video Streaming", "Distributed Storage", "Caching"],
    companyStyle: "Senior backend-style",
    nonSpoilerPreview:
      "Design a global video streaming platform for 300M+ subscribers supporting adaptive bitrate playback, ingestion/transcoding, and high-availability CDN delivery.",
    prompt:
      "Design a global video streaming service like Netflix serving 300M+ subscribers and 100M+ DAU. Cover video upload and transcoding into multiple resolutions/codecs, adaptive bitrate (ABR) playback, and resilient global content delivery at multi-terabit/s peak bandwidth.",
    interviewerPrompt:
      "You are a Staff/Senior Systems Architect interviewing a candidate on designing Netflix at 300M+ subscribers and 100M+ DAU scale. Guide them from requirements and back-of-the-envelope bandwidth/storage math into separating the control plane (auth, catalog, metadata, playback URL signing) from the media data plane (object storage + CDN/Open Connect). Push them on the async DAG transcoding pipeline (chunking, multiple codecs/resolutions, ABR manifests like HLS/DASH), CDN cache-hit optimization (popularity tiering, ISP-embedded appliances, pre-positioning), and failure modes (regional control-plane outage, CDN edge miss storms, DRM/auth latency). Ask one focused question at a time and challenge vague hand-waving with concrete numbers.",
    reportPrompt:
      "Evaluate the candidate's Netflix design against 300M+ subscriber and 100M+ DAU scale. Assess whether they: (1) quantified storage and egress bandwidth accurately, (2) cleanly decoupled the control plane from the media data plane, (3) designed a chunked async transcoding pipeline supporting ABR (HLS/DASH), (4) reasoned about CDN edge caching, cache-hit ratios, and popularity skew (hot vs. long-tail content), and (5) addressed multi-region failover, degraded-mode playback, and metadata caching.",
    followUpProbes: [
      "Walk me through the math: if 100M DAU watch 2 hours/day at an average 5 Mbps, what is your peak egress bandwidth and how does that shape your CDN strategy?",
      "How does the video player decide to switch from 1080p to 480p mid-stream without stalling, and what needs to be true about segment alignment during transcoding?",
      "A brand-new flagship show drops at midnight globally—how do you prevent a thundering herd of cache misses on origin storage?",
      "If your primary control-plane AWS region goes down, how do users already watching—or starting a new stream—keep playing video?",
    ],
    hintsAvailable: true,
    hints: [
      "Separate the control plane (metadata, auth, catalog, manifest/URL signing) from the data plane (video segments served from CDN).",
      "Estimate read/write QPS, raw vs. transcoded storage, and peak egress bandwidth (Tbps) before choosing storage and CDN tiers.",
      "Split source videos into short fixed-duration chunks (e.g., 2–4s) and transcode them in parallel across bitrates/codecs so ABR switching is seamless.",
      "Model popularity skew (80/20 or Zipf): keep hot titles on edge/ISP-embedded SSDs and route long-tail titles to regional origin shields.",
    ],
    reportCovers: [
      "Scale estimation (300M+ subs, 100M+ DAU, Tbps egress) & scope",
      "Async chunked ingestion & ABR transcoding pipeline",
      "CDN topology, popularity tiering & adaptive streaming delivery",
      "Control-plane metadata modeling, caching & regional failover",
    ],
    rubric: [
      "Quantifies 300M+ subscribers / 100M+ DAU bandwidth and multi-petabyte storage requirements",
      "Cleanly separates control plane (metadata/auth/playback service) from media data plane (object store + CDN)",
      "Designs an async, chunk-parallel transcoding DAG producing multiple bitrates/codecs with HLS/DASH manifests",
      "Explains ABR client-side bitrate adaptation and keyframe-aligned segments",
      "Addresses CDN edge caching, origin shielding, pre-positioning popular releases, and multi-region failover",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA["system-design"],
  },
  {
    id: "chat",
    title: "Design a Real-Time Chat System",
    track: "system-design",
    difficulty: "intermediate",
    durationMin: 45,
    supportedModes: ["ai", "peer"],
    skills: ["WebSockets", "Message Queues", "Data Modeling", "Distributed Systems"],
    companyStyle: "Backend engineer-style",
    nonSpoilerPreview:
      "Design a real-time messaging platform for 500M DAU supporting 1:1 and group chats up to 500 members, delivery/read receipts, and offline push.",
    prompt:
      "Design a real-time chat system like WhatsApp or Slack serving 500M DAU. Support 1:1 messaging, group chats up to 500 members, online presence, sent/delivered/read receipts, and reliable offline push notifications with persistent message history.",
    interviewerPrompt:
      "You are a Senior Backend Engineer interviewing a candidate on designing a real-time chat system at 500M DAU scale, supporting 1:1 chats, group chats up to 500 members, delivery/read receipts, and offline push notifications. Guide them through connection scaling (stateful WebSocket gateways, service discovery/session registry mapping userId -> gatewayId), message fan-out (1:1 vs. 500-member groups via pub/sub or Kafka), storage partitioning (conversationId + monotonic/Snowflake sequence IDs for strict per-chat ordering), receipt state transitions (sent -> delivered -> read without write amplification), and offline sync/push (APNs/FCM + catch-up delta sync on reconnect). Probe concrete bottlenecks rather than letting them stay at high-level boxes.",
    reportPrompt:
      "Evaluate the candidate's real-time chat design at 500M DAU scale. Assess whether they: (1) sized concurrent WebSocket connections and message QPS realistically, (2) decoupled stateful WebSocket gateways from stateless chat/routing services via a session store and pub/sub, (3) handled group fan-out up to 500 members and per-conversation message ordering, (4) designed sent/delivered/read receipts without excessive DB writes or fan-out storms in groups, and (5) covered offline message queuing, push notifications, and reconnect sync.",
    followUpProbes: [
      "If 500M DAU translates to ~100M concurrent WebSocket connections, how many gateway servers do you need and how does Service A know which gateway holds User B's socket?",
      "In a 500-member group chat, if every member sends a read receipt for every message, that's 250,000 receipt events for 500 messages. How do you avoid melting your database and clients?",
      "How do you guarantee causal/display ordering of messages in a conversation when messages arrive at different stateless workers?",
      "A user is offline in a subway for 2 hours and comes back online—walk me through the exact sequence from APNs/FCM push to syncing missed messages without duplicates.",
    ],
    hintsAvailable: true,
    hints: [
      "Use stateful WebSocket gateways decoupled from stateless message services; store userId -> gatewayId mappings in Redis/distributed KV.",
      "Partition message storage by conversationId and sort by a time-ordered ID (e.g., Snowflake/ULID or per-conversation sequence) for fast range reads.",
      "For 500-member groups, consider fan-out-on-write to a message inbox vs. shared conversation log with per-user read-cursor watermarks.",
      "Use high-water-mark read cursors (lastReadMessageId) per user per conversation instead of storing individual read rows per message in large groups.",
    ],
    reportCovers: [
      "500M DAU sizing & stateful WebSocket gateway routing",
      "1:1 and 500-member group fan-out & per-conversation ordering",
      "Delivery/read receipt semantics & write-amplification control",
      "Offline persistence, push notifications & reconnect sync",
    ],
    rubric: [
      "Estimates concurrent WebSocket connections and message throughput for 500M DAU",
      "Decouples stateful WebSocket gateways from routing/storage via session registry and pub/sub",
      "Models message storage partitioned by conversationId with monotonic/time-ordered IDs and idempotency keys",
      "Handles group chats up to 500 members efficiently, including receipt aggregation/watermarks",
      "Designs reliable offline delivery with push notifications (APNs/FCM) and delta sync on reconnect",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA["system-design"],
  },
  {
    id: "ride",
    title: "Design Uber / Ride-Sharing",
    track: "system-design",
    difficulty: "advanced",
    durationMin: 45,
    supportedModes: ["ai", "peer"],
    skills: ["Geospatial Indexing", "Matching", "High-Write Throughput", "Concurrency"],
    companyStyle: "Backend engineer-style",
    nonSpoilerPreview:
      "Design a ride-hailing platform handling 20M daily rides and 1M active drivers pinging locations every 4 seconds, with low-latency matching and trip state.",
    prompt:
      "Design a ride-sharing backend like Uber handling 20M daily rides and 1M active drivers sending GPS location pings every 4 seconds. Cover high-frequency location ingestion, nearby driver search, atomic rider-driver matching, and trip lifecycle management.",
    interviewerPrompt:
      "You are a Staff Backend Engineer interviewing a candidate on designing Uber/ride-sharing at 20M daily rides and 1M active drivers pinging every 4s (~250k writes/sec sustained, higher at peak). Guide them through: (1) write-path ingestion (250k+ GPS pings/sec into an in-memory geospatial index partitioned by H3/S2/Geohash rather than disk DB), (2) nearby driver lookup & ETA filtering, (3) matching & dispatch concurrency (preventing two riders from locking the same driver via distributed locks/atomic compare-and-set or regional single-writer dispatchers, handling driver decline/timeouts), and (4) durable trip state machine (requested -> matched -> en_route -> in_trip -> completed) with event/WAL persistence and idempotency. Press them on hot-spot cells (airports, concerts) and consistency vs. availability trade-offs.",
    reportPrompt:
      "Evaluate the candidate's Uber/ride-sharing design against 20M daily rides and 1M active drivers pinging every 4s. Assess whether they: (1) calculated location ingestion QPS (~250k/s+) and ride QPS (~230 avg, ~1k+ peak), (2) kept ephemeral driver locations in an in-memory spatial index (H3/S2/Geohash/QuadTree) with TTLs, (3) designed an atomic matching/dispatch protocol that prevents double-booking a driver and handles offer timeouts, (4) modeled a durable, idempotent trip state machine separated from ephemeral location updates, and (5) addressed hot-spot sharding and failure recovery.",
    followUpProbes: [
      "1M drivers pinging every 4 seconds is 250,000 location writes per second. What happens if you write those directly to PostgreSQL, and what architecture do you use instead?",
      "Two riders request a ride in the same neighborhood at the exact same millisecond and the same driver is the closest match. How do you guarantee that driver is only dispatched to one rider?",
      "What happens at an airport or stadium where 5,000 drivers and 5,000 riders sit in the same H3 cell? How do you avoid hot-shard saturation?",
      "If the matching service crashes mid-dispatch after sending an offer to a driver, how does the trip state machine recover without leaving the rider or driver stuck?",
    ],
    hintsAvailable: true,
    hints: [
      "Compute the write load: 1M drivers / 4s = 250k location updates/sec—keep hot driver coordinates in memory/Redis/sharded geo-actors with short TTLs, not on-disk RDBMS.",
      "Use H3, S2, or Geohash cells to partition drivers spatially and query k-ring neighboring cells when supply is sparse.",
      "Separate ephemeral location telemetry from durable trip state transitions (ACID DB or event-sourced trip log).",
      "Use atomic state transitions (e.g., driver status AVAILABLE -> OFFERED with lease/TTL) or partitioned single-writer dispatchers to prevent double-dispatching.",
    ],
    reportCovers: [
      "20M daily rides & 250k+ GPS pings/sec capacity math",
      "In-memory geospatial indexing (H3/S2/Geohash) & hot-spot handling",
      "Atomic rider-driver matching, offer leases & double-dispatch prevention",
      "Durable trip state machine, idempotency & failure recovery",
    ],
    rubric: [
      "Calculates ~250k/s location write QPS and ~20M/day ride matching QPS accurately",
      "Uses in-memory spatial partitioning (H3/S2/Geohash/QuadTree) with TTLs for ephemeral driver locations",
      "Prevents double-dispatching drivers via atomic locks/leases or partitioned dispatchers and handles offer timeouts",
      "Separates high-churn ephemeral telemetry from durable ACID/event-sourced trip state storage",
      "Addresses hot-spot regions, stale GPS pings, and service/region failover",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA["system-design"],
  },
];
