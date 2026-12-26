import { Modal } from 'react-native'
import { PopupBody, type Props } from './popup-body'

/** A question over the whole page. */
export function Popup(props: Props) {
  return (
    <Modal transparent animationType="fade" statusBarTranslucent onRequestClose={props.onClose}>
      <PopupBody {...props} />
    </Modal>
  )
}
