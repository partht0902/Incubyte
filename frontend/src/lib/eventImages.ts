import type { EventCategory } from '../api/events';

const CATEGORY_IMAGES: Record<EventCategory, string> = {
  CONCERT: '/images/concert.jpg',
  SPORTS: '/images/sports.jpg',
  CONFERENCE: '/images/conference.jpg',
  THEATRE: '/images/theatre.jpg',
};

export const HERO_BANNER_IMAGE = '/images/hero-events.jpg';

export function getEventImage(category: EventCategory): string {
  return CATEGORY_IMAGES[category] ?? HERO_BANNER_IMAGE;
}
