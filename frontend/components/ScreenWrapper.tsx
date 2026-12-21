import { Dimensions, ImageBackground, Platform, View, StatusBar as NativeStatusBar } from 'react-native'
import React from 'react'
import { ScreenWrapperProps } from '@/types'
import { colors } from '@/constants/theme'
import { StatusBar } from 'expo-status-bar'

const {height} = Dimensions.get('window')

const ScreenWrapper = ({
  style,
  children,
  showPattern=false,
  isModal=false,
  bgOpacity=1,
}:ScreenWrapperProps) => {
  let paddingTop = Platform.OS === 'android' ? (NativeNativeStatusBar.currentHeight || 0) : 40;
  let paddingBottom = 0;
  
  if(isModal){
    paddingTop = Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 5 : 45;
    paddingBottom = height * 0.02;
  }
  
  return (
    <ImageBackground
      style={{
        flex: 1,
        backgroundColor: isModal ? colors.white : colors.neutral900
      }}
      imageStyle={{opacity: showPattern ? bgOpacity : 0}}
      source={require('../images/bgPattern.png')}
    >
      <View
        style={[
          {
            paddingTop,
            paddingBottom,
            flex: 1,
          },
          style
        ]}
      >
        <StatusBar style="light" />
        {children}
      </View>
    </ImageBackground>
  )
}

export default ScreenWrapper
