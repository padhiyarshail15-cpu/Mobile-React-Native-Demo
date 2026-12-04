// Metro turns an imported image into an asset reference that <Image source> understands.
declare module '*.jpg' {
  import type { ImageSourcePropType } from 'react-native';

  const source: ImageSourcePropType;
  export default source;
}
