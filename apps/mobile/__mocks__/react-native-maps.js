// react-native-maps is a native view that Jest cannot load. This stand-in keeps what the app does
// with it: the map reports ready, it can be told to fit coordinates (mockFitToCoordinates records
// the calls), and a marker renders its children so tests can read them.
const React = require('react');

const { View } = require('react-native');

const mockFitToCoordinates = jest.fn();

const MapView = React.forwardRef(function MapView(props, ref) {
  const { children, onMapReady } = props;
  React.useImperativeHandle(ref, () => ({
    fitToCoordinates: mockFitToCoordinates,
  }));
  React.useEffect(() => {
    if (onMapReady) {
      onMapReady();
    }
    // The real map reports ready once, when it is created.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return React.createElement(View, { testID: 'map-view' }, children);
});

function Marker({ accessibilityLabel, children }) {
  return React.createElement(View, { accessibilityLabel }, children);
}

module.exports = {
  __esModule: true,
  default: MapView,
  Marker,
  mockFitToCoordinates,
};
