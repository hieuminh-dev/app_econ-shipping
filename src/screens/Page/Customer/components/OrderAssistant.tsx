import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import {
  askOrderAssistant,
  OrderAssistantMessage
} from '../../../../services/customer.service';

const INITIAL_MESSAGE: OrderAssistantMessage = {
  role: 'assistant',
  text: 'Xin chào! Tôi có thể giúp bạn tra cứu trạng thái, phí và lịch sử các đơn hàng của bạn.'
};

const OrderAssistant = () => {
  const navigation = useNavigation();
  const [messages, setMessages] = useState<OrderAssistantMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages, sending]);

  const handleSend = async () => {
    const message = input.trim();
    if (!message || sending) {
      return;
    }

    const history = messages.slice(1).slice(-6);
    setInput('');
    setMessages((current) => [...current, { role: 'user', text: message }]);
    setSending(true);

    try {
      const answer = await askOrderAssistant(message, history);
      setMessages((current) => [...current, { role: 'assistant', text: answer }]);
    } catch (error) {
      const errorText = error instanceof Error ? error.message : 'Không thể gửi câu hỏi';
      setMessages((current) => [...current, { role: 'assistant', text: errorText }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-gray-50"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View className="bg-white px-4 py-4 flex-row items-center shadow-sm">
        <TouchableOpacity onPress={() => navigation.goBack()} className="mr-4">
          <MaterialIcons name="arrow-back" size={24} color="#374151" />
        </TouchableOpacity>
        <View>
          <Text className="text-xl font-bold text-gray-800">Trợ lý đơn hàng</Text>
          <Text className="text-xs text-gray-500">Chỉ tra cứu đơn thuộc tài khoản của bạn</Text>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        className="flex-1 px-4 py-4"
        contentContainerStyle={{ paddingBottom: 12 }}
        keyboardShouldPersistTaps="handled"
      >
        {messages.map((message, index) => (
          <View
            key={`${message.role}-${index}`}
            className={`max-w-[85%] rounded-2xl px-4 py-3 mb-3 ${
              message.role === 'user'
                ? 'self-end bg-blue-600'
                : 'self-start bg-white border border-gray-200'
            }`}
          >
            <Text className={message.role === 'user' ? 'text-white' : 'text-gray-800'}>
              {message.text}
            </Text>
          </View>
        ))}
        {sending && (
          <View className="self-start bg-white rounded-2xl px-4 py-3 mb-3">
            <ActivityIndicator size="small" color="#2563eb" />
          </View>
        )}
      </ScrollView>

      <View className="flex-row items-end bg-white p-3 border-t border-gray-200">
        <TextInput
          className="flex-1 max-h-28 bg-gray-100 rounded-2xl px-4 py-3 mr-2 text-gray-800"
          value={input}
          onChangeText={setInput}
          placeholder="Ví dụ: Đơn gần nhất của tôi đang ở đâu?"
          multiline
          maxLength={1000}
          editable={!sending}
        />
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Gửi câu hỏi"
          className={`w-12 h-12 rounded-full items-center justify-center ${
            input.trim() && !sending ? 'bg-blue-600' : 'bg-gray-300'
          }`}
          onPress={handleSend}
          disabled={!input.trim() || sending}
        >
          <MaterialIcons name="send" size={22} color="white" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

export default OrderAssistant;
