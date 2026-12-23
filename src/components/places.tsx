import Link from "next/link";
import { List, MapPin, Share2, UserRound, Users } from "lucide-react";
/** Contacts and relationships are two more ways to look at the same funders, so they sit next to the map. */
const PEOPLE = [["contacts", "Contacts", UserRound], ["relationships", "Relationships", Users]] as const;
export const PeopleLinks = ({ at }: { at?: string }) => <>{PEOPLE.map(([k, l, I]) => <Link key={k} href={`/${k}`} aria-current={k === at ? "page" : undefined}><I size={18} aria-hidden />{l}</Link>)}</>;
export const Places = ({ at }: { at: "contacts" | "relationships" }) => <nav className="seg slide" aria-label="Explore">{([["map", "Map", MapPin], ["network", "Network", Share2], ["list", "List", List]] as const).map(([k, l, I]) => <Link key={k} href={`/explore?view=${k}`}><I size={18} aria-hidden />{l}</Link>)}<PeopleLinks at={at} /></nav>;
