// Short explanations of how terms are used in this tracker. These examples
// illustrate meanings. Only the linked, dated assessments supply evidence.
export const basics=[
  ['Threat vector','A route through which someone could harm a system or its users. For example, a deceptive email is a threat vector. Unauthorized access to an account is a possible outcome.','A2'],
  ['Safeguard','A measure intended to prevent harm or limit it. The tracker distinguishes a suggestion, published guidance, a lab test and use in a real system.','D2 E1'],
  ['AI agent','Software that uses a model to choose and carry out actions toward a goal. For example, an assistant may read a message and decide whether to open an app.','B4 E1'],
  ['Benchmark','A set of tasks and scoring rules used to compare systems under the same conditions. A benchmark may use simulated applications.','B4 E1'],
  ['Task completion','Whether the agent finished the task the user requested. For example, a safeguard might block a suspicious email but also prevent the assistant from sending an approved one.','E1 F5'],
  ['Attack success rate','The share of test cases that meet the evaluator’s definition of a successful attack. A study may count a click even if no one lost an account.','A2 E1'],
  ['Uplift','The improvement in performance when someone uses AI for a task. Measuring it requires a comparison with the same task performed without AI.','A1 B1'],
  ['Authentication','Checking who is making a request, for example by confirming the identity of the person signing in.','A3 C1'],
  ['Authorization','Deciding what an identified user or program may do. A person can sign in correctly and still lack permission to view someone else’s invoice.','B2 E2'],
  ['Access token','A digital pass a service accepts as proof of permission. It can be limited to certain tasks or expire after a set time.','C1 C3'],
  ['API key','A value that a program presents when it calls an online service. The service can use it to identify the caller or bill an account.','D1 F2'],
  ['Revocation','Withdrawing a permission or invalidating a digital pass. A service may have to end active sessions separately.','C3 E2'],
  ['Session','One period of activity in an application. A coding assistant may load shared settings each time a developer starts a new session.','C3 D3'],
  ['Privilege escalation','Acquiring more permissions than originally granted. An agent could gain administrative rights on the same machine without reaching another system.','C2'],
  ['Sandbox','An isolated environment for running software with limits on what it can reach or change.','E3'],
  ['Software build','The process of turning source code into software that can run. A release is a separate step that makes software available to users.','D2'],
  ['Code repository','A shared place to store code and review changes. It may enforce rules about who can approve a change.','D2 D3'],
  ['Log','A record of events in a system. A log can contain both facts recorded by the service and text supplied by outsiders.','C4 F5'],
  ['Industrial control system (ICS)','Equipment and software that monitor or operate physical processes, such as pumps at a water treatment plant.','F4'],
  ['MITRE ATT&CK','A catalog of behaviors used in cyber operations. A tactic describes a goal. A technique describes how someone pursues it. A code such as T1591 identifies one entry.','A1 D2'],
  ['MITRE ATLAS','A catalog of threats involving AI systems. Its labels describe whole techniques, which may cover more situations than one tracker entry.','B4 D3 E2 E4'],
  ['OWASP','A community that publishes software security guidance. Its API security list includes missing permission checks for individual records.','B2'],
  ['Security incident','An event that puts a system or its data at risk. An authorized test can still cause an incident if an agent exceeds its assigned boundaries.','E3 F1']
];
