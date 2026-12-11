import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import type { ScrollViewInstance, TextInputInstance } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  askOrderAssistant,
  OrderAssistantMessage
} from '../../../../services/customer.service';

const INITIAL_MESSAGE: OrderAssistantMessage = {
  role: 'assistant',
  text: 'Xin chào! Tôi có thể giúp bạn tra cứu trạng thái, phí và lịch sử các đơn hàng của bạn.'
};

const QUICK_PROMPTS = [
  'Đơn gần nhất của tôi đang ở đâu?',
  'Tôi muốn xem các đơn đang giao',
  'Phí giao hàng được tính thế nào?'
];

const OrderAssistant = () => {
  const navigation = useNavigation();
  const [messages, setMessages] = useState<OrderAssistantMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const inputRef = useRef<TextInputInstance | null>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [messages, sending]);

  useEffect(() => {
    const keyboardSubscription = Keyboard.addListener('keyboardDidShow', () => {
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    });
    return () => keyboardSubscription.remove();
  }, []);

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

  const handleQuickPrompt = (prompt: string) => {
    setInput(prompt);
    inputRef.current?.focus();
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: '#F3F6FB' }}
      edges={['top', 'right', 'bottom', 'left']}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View className="bg-white border-b border-slate-100">
          <View className="w-full max-w-[760px] self-center flex-row items-center px-4 py-3">
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Quay lại"
              onPress={() => navigation.goBack()}
              className="mr-3 h-11 w-11 items-center justify-center rounded-full bg-slate-100"
            >
              <MaterialIcons name="arrow-back" size={23} color="#1E3A5F" />
            </TouchableOpacity>
            <View className="mr-3 h-11 w-11 items-center justify-center rounded-2xl bg-blue-700">
              <MaterialIcons name="support-agent" size={25} color="#FFFFFF" />
            </View>
            <View className="flex-1">
              <Text className="text-base font-bold text-slate-900">Trợ lý đơn hàng</Text>
              <Text className="mt-0.5 text-xs text-slate-500">
                Hỗ trợ tra cứu đơn hàng của bạn
              </Text>
            </View>
            <View className="rounded-full bg-emerald-50 px-2.5 py-1.5">
              <Text className="text-[11px] font-semibold text-emerald-700">SFlash</Text>
            </View>
          </View>
        </View>

        <ScrollView
          ref={scrollRef}
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 20, paddingBottom: 16 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          <View className="w-full max-w-[760px] self-center">
            <View className="mb-4 flex-row items-end">
              <View className="mr-2 h-8 w-8 items-center justify-center rounded-xl bg-blue-100">
                <MaterialIcons name="support-agent" size={18} color="#1D4ED8" />
              </View>
              <View className="max-w-[88%] rounded-2xl rounded-bl-md border border-slate-100 bg-white px-4 py-3 shadow-sm">
                <Text className="text-sm leading-6 text-slate-800">{messages[0].text}</Text>
              </View>
            </View>

            {messages.length === 1 && (
              <View className="mb-5 ml-10">
                <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Gợi ý câu hỏi
                </Text>
                <View className="flex-row flex-wrap">
                  {QUICK_PROMPTS.map((prompt) => (
                    <TouchableOpacity
                      key={prompt}
                      accessibilityRole="button"
                      onPress={() => handleQuickPrompt(prompt)}
                      className="mb-2 mr-2 rounded-full border border-blue-100 bg-white px-3 py-2"
                    >
                      <Text className="text-xs font-medium text-blue-700">{prompt}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {messages.slice(1).map((message, index) => {
              const isUser = message.role === 'user';
              return (
                <View
                  key={`${message.role}-${index}`}
                  className={`mb-4 w-full flex-row items-end ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <View className="mr-2 h-8 w-8 items-center justify-center rounded-xl bg-blue-100">
                      <MaterialIcons name="support-agent" size={18} color="#1D4ED8" />
                    </View>
                  )}
                  <View
                    className={`max-w-[84%] rounded-2xl px-4 py-3 ${
                      isUser
                        ? 'rounded-br-md bg-blue-700'
                        : 'rounded-bl-md border border-slate-100 bg-white shadow-sm'
                    }`}
                  >
                    <Text className={`text-sm leading-6 ${isUser ? 'text-white' : 'text-slate-800'}`}>
                      {message.text}
                    </Text>
                  </View>
                </View>
              );
            })}

            {sending && (
              <View className="mb-4 flex-row items-end">
                <View className="mr-2 h-8 w-8 items-center justify-center rounded-xl bg-blue-100">
                  <MaterialIcons name="support-agent" size={18} color="#1D4ED8" />
                </View>
                <View className="flex-row items-center rounded-2xl rounded-bl-md border border-slate-100 bg-white px-4 py-3">
                  <ActivityIndicator size="small" color="#2563EB" />
                  <Text className="ml-2 text-xs text-slate-500">Đang tìm câu trả lời...</Text>
                </View>
              </View>
            )}
          </View>
        </ScrollView>

        <View className="border-t border-slate-200 bg-white px-3 pt-3 pb-2">
          <View className="w-full max-w-[760px] self-center">
            <View
              className={`flex-row items-end rounded-2xl border p-1.5 ${
                inputFocused ? 'border-blue-400 bg-white' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <TextInput
                ref={inputRef}
                className="max-h-28 min-h-11 flex-1 px-3 py-2.5 text-sm text-slate-800"
                style={{ textAlignVertical: 'center' }}
                value={input}
                onChangeText={setInput}
                onFocus={() => setInputFocused(true)}
                onBlur={() => setInputFocused(false)}
                placeholder="Nhập câu hỏi của bạn..."
                placeholderTextColor="#94A3B8"
                multiline
                maxLength={1000}
                editable={!sending}
                accessibilityLabel="Nội dung tin nhắn"
              />
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Gửi câu hỏi"
                className={`mb-0.5 h-11 w-11 items-center justify-center rounded-xl ${
                  input.trim() && !sending ? 'bg-blue-700' : 'bg-slate-300'
                }`}
                onPress={handleSend}
                disabled={!input.trim() || sending}
              >
                <MaterialIcons name="send" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            <Text className="mt-2 text-center text-[10px] text-slate-400">
              Trợ lý chỉ tra cứu thông tin đơn hàng thuộc tài khoản của bạn
            </Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default OrderAssistant;
