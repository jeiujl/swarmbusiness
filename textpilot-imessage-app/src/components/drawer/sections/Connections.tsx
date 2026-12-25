import { AddressBookIcon } from "@phosphor-icons/react/AddressBook";
import { CalendarBlankIcon } from "@phosphor-icons/react/CalendarBlank";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react/EnvelopeSimple";
import { ListChecksIcon } from "@phosphor-icons/react/ListChecks";

const CONNECTIONS = [
  { name: "Calendar", use: "Checks your day before it books anything", Icon: CalendarBlankIcon },
  { name: "Contacts", use: "Knows who Jake and Mom are", Icon: AddressBookIcon },
  { name: "Mail", use: "Drafts replies and waits for your yes", Icon: EnvelopeSimpleIcon },
  { name: "Reminders", use: "Keeps the list you add to", Icon: ListChecksIcon },
];

export function Connections() {
  return (
    <>
      <ul className="drawer-list">
        {CONNECTIONS.map(({ name, use, Icon }) => (
          <li key={name} className="drawer-row" data-flow>
            <span className="drawer-lead">
              <Icon className="drawer-glyph" size={19} aria-hidden="true" />
            </span>
            <div className="drawer-body">
              <div className="drawer-fact">
                <span className="drawer-text">{name}</span>
                <span className="drawer-note">{use}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <p className="drawer-aside" data-flow>
        Sample accounts, all of them. Nothing here is connected to yours.
      </p>
    </>
  );
}
