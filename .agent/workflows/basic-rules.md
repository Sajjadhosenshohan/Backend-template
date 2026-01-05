---
description: 
---

Backend Rules :

1. Modular Structure Only
All backend code must live inside /modules.
Each feature must have its own route, controller, and service files.
if need other utiles func write it in the module by the name of utiles 

2. Mandatory Route Comments
Every API route must include a clear comment.
The comment should describe the API purpose and access level.

3. Strict Layered Flow
Code flow must be Route → Controller → Service → DB.
No business logic in routes or controllers.

4. Follow Existing Code Pattern
Use the same route, controller, and service patterns already in the project.
Custom patterns or response formats are not allowed.

5. Responsibility Separation
Controllers manage req/res, services handle business logic only.