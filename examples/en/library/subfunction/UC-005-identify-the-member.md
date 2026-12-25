---
tags: [front desk, identity]
---

# UC-005: Identify the member

- Scope: Komorebi Library lending system
- Level: Subfunction
- Primary actor: Member
- Minimal guarantees: Someone who could not be identified never sees another member's loans or reservations
- Success guarantees: The system knows which registered member it is dealing with
- Trigger: The calling use case needs to know who the member is

## Main Success Scenario

1. The member presents a library card.
2. The system checks it against the register and confirms that it has not expired.

## Extensions

1a. The member forgot the card:
  1a1. The member gives the librarian a name and date of birth.
  1a2. The librarian confirms who the member is and tells the system. Continue at step 2.
  1a2a. The librarian cannot confirm who the member is:
    1a2a1. The librarian tells the member so. The use case fails.

2a. The registration has expired:
  2a1. The member gives a current address.
  2a2. The system renews the registration. The use case succeeds.

2b. There is no registration:
  2b1. The system says that there is no registration. The use case fails.

## Related information

- Secondary actors: Librarian
- Parent use case: [UC-002](../lending/user-goal/UC-002-borrow-books.md) step 1, [UC-003](../reservation/user-goal/UC-003-reserve-a-book.md) step 4
