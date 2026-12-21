import type { ImageSourcePropType } from 'react-native';

import ahmedabad from '../../../../../assets/images/cities/ahmedabad.jpg';
import bengaluru from '../../../../../assets/images/cities/bengaluru.jpg';
import chennai from '../../../../../assets/images/cities/chennai.jpg';
import delhi from '../../../../../assets/images/cities/delhi.jpg';
import hyderabad from '../../../../../assets/images/cities/hyderabad.jpg';
import kolkata from '../../../../../assets/images/cities/kolkata.jpg';
import london from '../../../../../assets/images/cities/london.jpg';
import mumbai from '../../../../../assets/images/cities/mumbai.jpg';
import type { Location } from '../../types';

// CC0 or public domain; see assets/licenses/explore-photos-CREDIT.txt.
const PHOTOS: Record<string, ImageSourcePropType> = {
  'IN:Ahmedabad': ahmedabad,
  'IN:Bengaluru': bengaluru,
  'IN:Chennai': chennai,
  'IN:Delhi': delhi,
  'IN:Hyderabad': hyderabad,
  'IN:Kolkata': kolkata,
  'GB:London': london,
  'IN:Mumbai': mumbai,
};

// Null for a place without a photo, such as one made popular later in the API.
export function popularPhoto({
  countryCode,
  name,
}: Location): ImageSourcePropType | null {
  return PHOTOS[`${countryCode}:${name}`] ?? null;
}
