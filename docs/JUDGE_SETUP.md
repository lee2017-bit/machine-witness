# Machine Witness: setup for judges

Everything below works on a fresh Jira Cloud site with no robot, no sensors and no extra configuration. Total time: about 3 minutes.

## Requirements

- A Jira Cloud site where you are a site admin (a free developer site is fine).
- Any Jira project where you are a project admin. A new "Kanban" software space works.
- Optional: Jira Service Management (for worker reports from the customer portal) and Rovo (for the Safety Brief agent). The core flow works without either.

## 1. Install (1 minute)

1. Open the installation link from the Devpost submission.
2. Choose your site, select **Jira**, and approve the permissions:
   - `read:jira-work`, `write:jira-work`: create and update hotspot work items and comments.
   - `storage:app`: store close-call events and hotspots in Forge SQL.
   - `read:servicedesk-request`, `read/write:requesttype:jira-service-management`: only used if you enable portal reporting.
   - `read/write/delete:object:jira`: only used if a site admin connects the Teamwork Graph connector (step 5).

The app runs entirely on Atlassian (no egress, no external backend).

## 2. Load the demo site (30 seconds)

1. Open your project. In the space's top tabs, open **Machine Witness** (it may be under **More**).
2. Go to **Setup** and press **Install demo site**. Wait about 20 seconds.

This loads a fictional assembly and distribution site with 45 days of close calls and creates two earlier hotspot work items in your project:
- **A1 Receiving dock**: a corrective action 20 days ago (traffic lights) that worked.
- **C2 Canteen walkway crossing**: a corrective action 18 days ago (repainted crossing) that did not.

## 3. See the main flow (1 minute)

1. Press **Run hotspot scan** (top right). You should see:
   - **New hotspot B7**: a new work item for the blind corner where machines logged ~15 close calls and people reported 1.
   - **A1**: verified effective, work item closed with the before/after numbers in a comment.
   - **C2**: no measurable drop, work item reopened.
2. The **Witness board** tab shows the witness gap (machine-logged vs person-reported close calls), the sensor floor with the witness log, and each zone's machine vs people counts. A person's report that matches a machine event at the same spot shortly before is marked with ✓ and a dotted line on the floor.
3. Press **Simulate shift** to stream live close calls onto the sensor floor (they pulse as they arrive).
4. Open **Hotspots** (three lanes: Needs action, Verifying fix, Fix worked), then click the new **B7** work item. The **Near-miss evidence** panel on the right shows machine vs people counts, the 45-day trend, worker notes and **Measured on this site**: the fixes with a final verdict (the A1 traffic lights worked, −89%; the C2 repaint did not, −23%). Record a corrective action there to start its check: a verdict on day 14, or on day 28 when the drop looks promising but is not yet conclusive.

## 4. Optional: Rovo Safety Brief and MCP tools

On a site with Rovo, press **Ask Safety Brief** on the Witness board, or open Rovo chat and pick the **Machine Witness Safety Brief** agent. Try "Prepare Monday's toolbox talk from the last 30 days". The agent quotes only numbers returned by the app's actions.

The same tools are exposed through the Atlassian MCP server (`rovo:mcp`, server name "Machine Witness"); the open [skill file](https://github.com/lee2017-bit/machine-witness-docs/blob/main/SKILL.md) describes them for third-party agents. MCP clients can use them only after an organization admin turns this on: **Atlassian Administration → Apps → your site → Connected apps → Machine Witness → View app details → Tools → Enable tools**.

Then connect your MCP client to the app's own endpoint, `https://mcp.atlassian.com/forge/e49ff9dc-a7eb-470d-9114-aaf14692d3d1`: sign in on the OAuth screen and pick the site where the app is installed. With Claude Code: `claude mcp add --transport http machine-witness https://mcp.atlassian.com/forge/e49ff9dc-a7eb-470d-9114-aaf14692d3d1`, then run `/mcp` to sign in. The tools are not listed on the general Atlassian MCP connection (`mcp.atlassian.com/v1/mcp`).

## 5. Optional: Teamwork Graph connector (Rovo Search and Chat)

The connector sends one close-call log per zone to Teamwork Graph: counts, equipment IDs, matches between person reports and machine events, and hotspot work items. Person-report notes are never sent. The logs are visible to everyone on the site and refresh after every scan.

1. **Atlassian Administration → Apps → your site → Connected apps → Machine Witness → View app details → Connections**.
2. Under **Teamwork Graph connectors**, press **Connect** next to **Machine Witness close calls**, then **Connect** again.
3. After a few minutes, search Rovo for "Close calls B7", or ask Rovo Chat "How many protective stops were logged at the B7 corner?".

Disconnecting removes the logs from Teamwork Graph.

## 6. Optional: worker reports from the JSM portal

1. In **Setup → Worker reports (JSM portal)**, pick a service project and press **Create "Report a near miss"** (or pick an existing request type and press **Use this request type**).
   Jira creates new request types hidden from the portal: in that service space, open **Space settings → Request types** and add "Report a near miss" to a portal group. For anonymous reporting, also allow it in the site's help center permissions and set the space's customer permissions to open.
2. Open the request type link shown there (or a zone poster link such as `...?zone=B7`). The form shows a tap-to-locate floor plan, also for customers and anonymous users if your portal allows them.
3. Submit. The request gets a thank-you comment and the report appears on the Witness board as a person-reported close call, matched to a machine event if one was logged at the same spot shortly before.

## 7. Optional: send a machine event

**Setup → Connect machines** shows the signed ingest URL, the secret and a `curl` example. The event format is documented in [EVENT_SCHEMA.md](https://github.com/lee2017-bit/machine-witness-docs/blob/main/EVENT_SCHEMA.md).

## Notes

- Scans run hourly; right after **Install demo site** the hourly scan pauses for 2 hours so the first scan you press is the one you see.
- How reliable the fix check is, measured on 300,000 simulated fixes: [VERIFICATION_STUDY.md](https://github.com/lee2017-bit/machine-witness-docs/blob/main/VERIFICATION_STUDY.md).
- **Install demo site** replaces existing Machine Witness data (it never deletes Jira work items).
- The app does not control machines and is not a functional safety system.
