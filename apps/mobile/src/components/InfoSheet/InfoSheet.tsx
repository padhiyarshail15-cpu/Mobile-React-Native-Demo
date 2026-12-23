import type { ReactNode } from 'react';

import { Linking, Modal, Pressable, ScrollView, View } from 'react-native';

import { Chip, Text } from '@repo/ui';

import { useStyles } from './info-sheet.styles';

type InfoSheetProps = {
  title: string;
  onClose: () => void;
  children: ReactNode;
};

// A bottom sheet for "where do these numbers come from". Mount it when it should open.
export function InfoSheet({ title, onClose, children }: InfoSheetProps) {
  const styles = useStyles();
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={styles.overlay}
        accessibilityLabel={`Close ${title.toLowerCase()}`}
        onPress={onClose}>
        {/* A plain View stops taps inside the sheet from reaching the overlay. */}
        <View style={styles.sheet} onStartShouldSetResponder={() => true}>
          <View style={styles.top}>
            <Text
              variant="heading"
              accessibilityRole="header"
              style={styles.title}>
              {title}
            </Text>
            <Chip label="Close" onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={styles.body}>
            {children}
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
}

export function InfoSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <Text variant="body" style={styles.sectionTitle}>
        {title}
      </Text>
      {children}
    </View>
  );
}

export function InfoSource({
  heading,
  details,
  attribution,
  url,
}: {
  heading: string;
  details: string;
  attribution: string;
  url: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.source}>
      <Text style={styles.sourceHeading}>{heading}</Text>
      <Text variant="caption" muted>
        {details}
      </Text>
      <Text variant="caption" muted>
        {attribution}
      </Text>
      <InfoLink url={url} />
    </View>
  );
}

export function InfoLink({ url }: { url: string }) {
  const styles = useStyles();
  return (
    <Text
      variant="caption"
      style={styles.link}
      accessibilityRole="link"
      onPress={() => {
        Linking.openURL(url).catch(() => undefined);
      }}>
      {url}
    </Text>
  );
}
